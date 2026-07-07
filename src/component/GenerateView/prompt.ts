import {
  ENTITY_TAG,
  type Cut,
  type Entity,
  type Resource,
  type Scene,
} from "../../domain";
import type { Ontology } from "../RichText/RichText";

export type Asset =
  | { kind: "entity"; key: string; label: string; entity: Entity }
  | { kind: "resource"; key: string; label: string; resource: Resource };

export const collectEntityIds = (cut: Cut): string[] => {
  const ids: string[] = [];
  for (const segment of cut.segments) {
    const texts = [
      segment.dialogue.text,
      segment.action.description,
      segment.camera.description,
      segment.soundEffect.name,
    ];
    for (const text of texts) {
      for (const match of text.matchAll(ENTITY_TAG)) {
        ids.push(match[1]);
      }
    }
  }
  return ids;
};

export const collectAssets = (
  cuts: Cut[],
  scenes: Scene[],
  ontology: Ontology,
  resources: Record<string, Resource>,
): Asset[] => {
  const seen = new Set<string>();
  const covered = new Set<string>();
  const list: Asset[] = [];

  const addEntity = (id: string) => {
    const key = `entity:${id}`;
    if (seen.has(key)) return;
    seen.add(key);
    const entity = ontology[id];
    if (entity) {
      list.push({ kind: "entity", key, label: entity.name, entity });
      for (const resourceId of entity.resources) covered.add(resourceId);
    }
  };
  const addResource = (id: string) => {
    const key = `resource:${id}`;
    if (seen.has(key) || covered.has(id)) return;
    seen.add(key);
    const resource = resources[id];
    if (resource) {
      list.push({
        kind: "resource",
        key,
        label: resource.caption || resource.id,
        resource,
      });
    }
  };

  for (const scene of scenes) {
    if (scene.set) addEntity(scene.set);
  }
  for (const cut of cuts) {
    for (const id of collectEntityIds(cut)) addEntity(id);
  }
  for (const cut of cuts) {
    for (const segment of cut.segments) {
      const pictureId =
        segment.picture.kind === "image"
          ? segment.picture.image
          : segment.picture.sceneShot;
      if (pictureId) addResource(pictureId);
    }
  }
  return list;
};

export const compilePrompt = ({
  style,
  cuts,
  scenes,
  ontology,
  assets,
  maxImages,
}: {
  style: string;
  cuts: Cut[];
  scenes: Scene[];
  ontology: Ontology;
  assets: Asset[];
  maxImages: number;
}): string => {
  const referenced = assets.slice(0, maxImages);
  const imageIndex = new Map<string, number>();
  referenced.forEach((asset, index) => imageIndex.set(asset.key, index + 1));

  const mention = (key: string): string => {
    const index = imageIndex.get(key);
    return index ? ` (@image${index})` : "";
  };

  const resolve = (text: string): string =>
    text.replace(ENTITY_TAG, (_, id: string) => {
      const entity = ontology[id];
      if (!entity) return id;
      return `${entity.name}${mention(`entity:${id}`)}`;
    });

  const lines: string[] = [];

  if (style.trim()) {
    lines.push(`Style: ${style.trim()}`);
    lines.push("");
  }

  if (referenced.length > 0) {
    lines.push("References:");
    for (const asset of referenced) {
      const index = imageIndex.get(asset.key);
      if (asset.kind === "entity") {
        const description = resolve(asset.entity.description).trim();
        lines.push(
          `@image${index} = ${asset.entity.name} (${asset.entity.kind})` +
            (description ? `: ${description}` : ""),
        );
      } else {
        const caption = asset.resource.caption.trim();
        lines.push(
          `@image${index} = reference picture` +
            (caption ? `: ${caption}` : ""),
        );
      }
    }
    lines.push("");
  }

  let cutNo = 0;
  scenes.forEach((scene, sceneIndex) => {
    const sceneCuts = scene.cuts
      .map((id) => cuts.find((cut) => cut.id === id))
      .filter((cut): cut is Cut => cut !== undefined);
    if (sceneCuts.length === 0) return;

    const set = scene.set ? ontology[scene.set] : undefined;
    lines.push(
      `Scene ${sceneIndex + 1}` +
        (set ? ` — location: ${set.name}${mention(`entity:${set.id}`)}` : ""),
    );

    sceneCuts.forEach((cut, cutIndex) => {
      cutNo++;
      const total = cut.segments.reduce((sum, s) => sum + s.duration, 0);
      lines.push(`Cut ${cutNo} [${total}s]`);

      cut.segments.forEach((segment, segmentIndex) => {
        let indent = "  ";
        if (cut.segments.length > 1) {
          lines.push(`  Beat ${segmentIndex + 1} (${segment.duration}s):`);
          indent = "    ";
        }
        const action = resolve(segment.action.description).trim();
        const camera = resolve(segment.camera.description).trim();
        const dialogue = resolve(segment.dialogue.text).trim();
        const sound = resolve(segment.soundEffect.name).trim();
        if (action) lines.push(`${indent}Action: ${action}`);
        if (camera) lines.push(`${indent}Camera: ${camera}`);
        if (dialogue) lines.push(`${indent}Dialogue: "${dialogue}"`);
        if (sound) lines.push(`${indent}Sound: ${sound}`);
      });

      if (cut.continuesToNext && cutIndex < sceneCuts.length - 1) {
        lines.push(
          `  (Cut ${cutNo + 1} is continuous with this cut in the story's time and space, at a new camera angle)`,
        );
      }
    });
    lines.push("");
  });

  return lines.join("\n").trim() + "\n";
};

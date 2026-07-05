export type PackSize = { width: number; height: number };

export type PackedBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Packing = {
  width: number;
  height: number;
  boxes: PackedBox[];
  waste: number;
};

type Node = {
  x: number;
  y: number;
  width: number;
  height: number;
  used: boolean;
  right: Node | null;
  down: Node | null;
};

const node = (x: number, y: number, width: number, height: number): Node => ({
  x,
  y,
  width,
  height,
  used: false,
  right: null,
  down: null,
});

const findNode = (root: Node, width: number, height: number): Node | null => {
  if (root.used) {
    return (
      (root.right && findNode(root.right, width, height)) ||
      (root.down && findNode(root.down, width, height))
    );
  }
  if (width <= root.width && height <= root.height) return root;
  return null;
};

const splitNode = (target: Node, width: number, height: number): Node => {
  target.used = true;
  target.down = node(
    target.x,
    target.y + height,
    target.width,
    target.height - height,
  );
  target.right = node(
    target.x + width,
    target.y,
    target.width - width,
    height,
  );
  return target;
};

const growNode = (
  state: { root: Node },
  width: number,
  height: number,
): Node | null => {
  const root = state.root;
  const canGrowDown = width <= root.width;
  const canGrowRight = height <= root.height;
  const shouldGrowRight =
    canGrowRight && root.height >= root.width + width;
  const shouldGrowDown = canGrowDown && root.width >= root.height + height;

  const growRight = (): Node | null => {
    const grown = node(0, 0, root.width + width, root.height);
    grown.used = true;
    grown.down = root;
    grown.right = node(root.width, 0, width, root.height);
    state.root = grown;
    const found = findNode(grown, width, height);
    return found ? splitNode(found, width, height) : null;
  };

  const growDown = (): Node | null => {
    const grown = node(0, 0, root.width, root.height + height);
    grown.used = true;
    grown.right = root;
    grown.down = node(0, root.height, root.width, height);
    state.root = grown;
    const found = findNode(grown, width, height);
    return found ? splitNode(found, width, height) : null;
  };

  if (shouldGrowRight) return growRight();
  if (shouldGrowDown) return growDown();
  if (canGrowRight) return growRight();
  if (canGrowDown) return growDown();
  return null;
};

export const packRects = (sizes: PackSize[]): Packing => {
  if (sizes.length === 0) return { width: 0, height: 0, boxes: [], waste: 0 };

  const order = sizes
    .map((size, index) => ({ size, index }))
    .sort(
      (a, b) =>
        Math.max(b.size.width, b.size.height) -
        Math.max(a.size.width, a.size.height),
    );

  const first = order[0].size;
  const state = { root: node(0, 0, first.width, first.height) };
  const boxes: PackedBox[] = new Array(sizes.length);

  for (const { size, index } of order) {
    const found = findNode(state.root, size.width, size.height);
    const placed = found
      ? splitNode(found, size.width, size.height)
      : growNode(state, size.width, size.height);
    if (!placed) continue;
    boxes[index] = {
      x: placed.x,
      y: placed.y,
      width: size.width,
      height: size.height,
    };
  }

  let maxX = 0;
  let maxY = 0;
  let area = 0;
  for (const box of boxes) {
    if (!box) continue;
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
    area += box.width * box.height;
  }
  const total = maxX * maxY;
  return {
    width: maxX,
    height: maxY,
    boxes,
    waste: total > 0 ? 1 - area / total : 0,
  };
};

use std::fs;
use std::io::Cursor;
use std::path::Path;

use image::imageops::FilterType;
use image::{imageops, DynamicImage, Rgba, RgbaImage};

use crate::domain::{Entity, Project, Resource};
use crate::pack::{pack_rects, PackSize};

const TILE: u32 = 320;
const PAPER: Rgba<u8> = Rgba([255, 255, 255, 255]);
const WASH: Rgba<u8> = Rgba([231, 236, 250, 255]);

pub trait Preview {
    fn preview(&self, project: &Project, dir: &Path) -> Result<Vec<u8>, String>;
}

fn is_world(path: &str) -> bool {
    path.ends_with(".json") || path.ends_with(".glb") || path.ends_with(".gltf")
}

fn encode_png(image: RgbaImage) -> Result<Vec<u8>, String> {
    let mut bytes = Vec::new();
    DynamicImage::ImageRgba8(image)
        .write_to(&mut Cursor::new(&mut bytes), image::ImageFormat::Png)
        .map_err(|e| e.to_string())?;
    Ok(bytes)
}

fn world_tile() -> RgbaImage {
    RgbaImage::from_pixel(TILE, TILE * 9 / 16, WASH)
}

fn resource_tile(resource: &Resource, dir: &Path) -> Result<RgbaImage, String> {
    if is_world(&resource.path) {
        return Ok(world_tile());
    }
    let bytes = fs::read(dir.join(&resource.path)).map_err(|e| e.to_string())?;
    let decoded = image::load_from_memory(&bytes).map_err(|e| e.to_string())?;
    let longest = decoded.width().max(decoded.height()).max(1);
    let scale = TILE as f32 / longest as f32;
    let width = ((decoded.width() as f32 * scale) as u32).max(1);
    let height = ((decoded.height() as f32 * scale) as u32).max(1);
    Ok(decoded
        .resize_exact(width, height, FilterType::Triangle)
        .to_rgba8())
}

impl Preview for Resource {
    fn preview(&self, _project: &Project, dir: &Path) -> Result<Vec<u8>, String> {
        if is_world(&self.path) {
            return encode_png(world_tile());
        }
        fs::read(dir.join(&self.path)).map_err(|e| e.to_string())
    }
}

impl Preview for Entity {
    fn preview(&self, project: &Project, dir: &Path) -> Result<Vec<u8>, String> {
        let tiles: Vec<RgbaImage> = self
            .resources()
            .iter()
            .filter_map(|id| project.resources.get(id))
            .filter_map(|resource| resource_tile(resource, dir).ok())
            .collect();

        if tiles.is_empty() {
            return encode_png(RgbaImage::from_pixel(640, 360, PAPER));
        }

        let sizes: Vec<PackSize> = tiles
            .iter()
            .map(|tile| PackSize {
                width: tile.width(),
                height: tile.height(),
            })
            .collect();
        let packing = pack_rects(&sizes);
        let mut canvas =
            RgbaImage::from_pixel(packing.width.max(1), packing.height.max(1), PAPER);
        for (tile, slot) in tiles.iter().zip(&packing.boxes) {
            if let Some(packed) = slot {
                imageops::overlay(&mut canvas, tile, packed.x as i64, packed.y as i64);
            }
        }
        encode_png(canvas)
    }
}

#[derive(Debug, Clone, Copy)]
pub struct PackSize {
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Clone, Copy)]
pub struct PackedBox {
    pub x: u32,
    pub y: u32,
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Clone)]
pub struct Packing {
    pub width: u32,
    pub height: u32,
    pub boxes: Vec<Option<PackedBox>>,
}

#[derive(Debug, Clone)]
struct Node {
    x: u32,
    y: u32,
    width: u32,
    height: u32,
    used: bool,
    right: Option<usize>,
    down: Option<usize>,
}

fn node(x: u32, y: u32, width: u32, height: u32) -> Node {
    Node {
        x,
        y,
        width,
        height,
        used: false,
        right: None,
        down: None,
    }
}

fn find(nodes: &[Node], index: usize, width: u32, height: u32) -> Option<usize> {
    let current = &nodes[index];
    if current.used {
        if let Some(right) = current.right {
            if let Some(found) = find(nodes, right, width, height) {
                return Some(found);
            }
        }
        if let Some(down) = current.down {
            return find(nodes, down, width, height);
        }
        return None;
    }
    if width <= current.width && height <= current.height {
        Some(index)
    } else {
        None
    }
}

fn split(nodes: &mut Vec<Node>, index: usize, width: u32, height: u32) -> usize {
    let (x, y, node_width, node_height) = {
        let current = &nodes[index];
        (current.x, current.y, current.width, current.height)
    };
    let down = nodes.len();
    nodes.push(node(x, y + height, node_width, node_height - height));
    let right = nodes.len();
    nodes.push(node(x + width, y, node_width - width, height));
    let current = &mut nodes[index];
    current.used = true;
    current.down = Some(down);
    current.right = Some(right);
    index
}

fn grow_right(nodes: &mut Vec<Node>, root: &mut usize, width: u32, height: u32) -> Option<usize> {
    let (root_width, root_height) = (nodes[*root].width, nodes[*root].height);
    let extension = nodes.len();
    nodes.push(node(root_width, 0, width, root_height));
    let grown = nodes.len();
    nodes.push(Node {
        x: 0,
        y: 0,
        width: root_width + width,
        height: root_height,
        used: true,
        right: Some(extension),
        down: Some(*root),
    });
    *root = grown;
    find(nodes, grown, width, height).map(|found| split(nodes, found, width, height))
}

fn grow_down(nodes: &mut Vec<Node>, root: &mut usize, width: u32, height: u32) -> Option<usize> {
    let (root_width, root_height) = (nodes[*root].width, nodes[*root].height);
    let extension = nodes.len();
    nodes.push(node(0, root_height, root_width, height));
    let grown = nodes.len();
    nodes.push(Node {
        x: 0,
        y: 0,
        width: root_width,
        height: root_height + height,
        used: true,
        right: Some(*root),
        down: Some(extension),
    });
    *root = grown;
    find(nodes, grown, width, height).map(|found| split(nodes, found, width, height))
}

fn grow(nodes: &mut Vec<Node>, root: &mut usize, width: u32, height: u32) -> Option<usize> {
    let (root_width, root_height) = (nodes[*root].width, nodes[*root].height);
    let can_grow_down = width <= root_width;
    let can_grow_right = height <= root_height;
    let should_grow_right = can_grow_right && root_height >= root_width + width;
    let should_grow_down = can_grow_down && root_width >= root_height + height;

    if should_grow_right {
        grow_right(nodes, root, width, height)
    } else if should_grow_down {
        grow_down(nodes, root, width, height)
    } else if can_grow_right {
        grow_right(nodes, root, width, height)
    } else if can_grow_down {
        grow_down(nodes, root, width, height)
    } else {
        None
    }
}

pub fn pack_rects(sizes: &[PackSize]) -> Packing {
    if sizes.is_empty() {
        return Packing {
            width: 0,
            height: 0,
            boxes: Vec::new(),
        };
    }

    let mut order: Vec<usize> = (0..sizes.len()).collect();
    order.sort_by_key(|&i| std::cmp::Reverse(sizes[i].width.max(sizes[i].height)));

    let first = sizes[order[0]];
    let mut nodes = vec![node(0, 0, first.width, first.height)];
    let mut root = 0;
    let mut boxes: Vec<Option<PackedBox>> = vec![None; sizes.len()];

    for &index in &order {
        let size = sizes[index];
        let placed = match find(&nodes, root, size.width, size.height) {
            Some(found) => Some(split(&mut nodes, found, size.width, size.height)),
            None => grow(&mut nodes, &mut root, size.width, size.height),
        };
        if let Some(slot) = placed {
            boxes[index] = Some(PackedBox {
                x: nodes[slot].x,
                y: nodes[slot].y,
                width: size.width,
                height: size.height,
            });
        }
    }

    let mut width = 0;
    let mut height = 0;
    for packed in boxes.iter().flatten() {
        width = width.max(packed.x + packed.width);
        height = height.max(packed.y + packed.height);
    }
    Packing {
        width,
        height,
        boxes,
    }
}

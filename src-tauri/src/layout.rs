// All sizes below are physical pixels. The monitor work area excludes the
// taskbar and can begin at a negative coordinate on a second display.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub enum Layout {
    #[default]
    Normal,
    Quick,
    Left,
    Right,
}

impl Layout {
    pub fn name(self) -> &'static str {
        match self {
            Self::Normal => "restore",
            Self::Quick => "quick",
            Self::Left => "left",
            Self::Right => "right",
        }
    }

    pub fn place(self, area: Rect, scale: f64, original: Rect) -> Rect {
        let px = |n: u32| (n as f64 * scale).round() as u32;
        let mut rect = match self {
            Self::Normal => original,
            Self::Quick => Rect {
                x: area.x + area.width as i32 - px(486) as i32,
                y: area.y + area.height as i32 - px(740) as i32,
                width: px(470),
                height: px(724),
            },
            Self::Left | Self::Right => {
                let width = (area.width / 2).max(px(420));
                Rect {
                    x: if self == Self::Right {
                        area.x + (area.width - width.min(area.width)) as i32
                    } else {
                        area.x
                    },
                    width,
                    ..area
                }
            }
        };
        rect.width = rect.width.min(area.width);
        rect.height = rect.height.min(area.height);
        rect.x = rect
            .x
            .clamp(area.x, area.x + (area.width - rect.width) as i32);
        rect.y = rect
            .y
            .clamp(area.y, area.y + (area.height - rect.height) as i32);
        rect
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const MONITOR: Rect = Rect {
        x: -1920,
        y: 40,
        width: 1920,
        height: 1040,
    };
    #[test]
    fn docked_halves_fit_negative_origin_work_area() {
        let left = Layout::Left.place(MONITOR, 1.25, MONITOR);
        let right = Layout::Right.place(MONITOR, 1.25, MONITOR);
        assert_eq!(left.x, -1920);
        assert_eq!(left.x + left.width as i32, right.x);
        assert_eq!(right.x + right.width as i32, 0);
        assert_eq!(right.y, 40);
        assert_eq!(left.height, 1040);
        assert_eq!(Layout::Left.name(), "left");
    }
    #[test]
    fn quick_scales_and_previous_window_stays_on_screen() {
        let quick = Layout::Quick.place(MONITOR, 1.25, MONITOR);
        assert_eq!(quick.width, 588);
        assert_eq!(quick.y + quick.height as i32, 1060);
        assert_eq!(Layout::Normal.place(MONITOR, 1.0, quick), quick);
        let small = Rect {
            x: 10,
            y: 0,
            width: 720,
            height: 540,
        };
        assert_eq!(Layout::Quick.place(small, 2.0, MONITOR), small);
        assert_eq!(Layout::Normal.place(small, 1.0, MONITOR), small);
    }
}

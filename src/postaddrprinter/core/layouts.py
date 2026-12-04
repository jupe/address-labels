"""Label sheet definitions: presets, user-defined sheets and geometry."""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass, field
from importlib import resources
from pathlib import Path

import yaml

from ..config import config_dir

PAGE_SIZES_MM: dict[str, tuple[float, float]] = {
    "A4": (210.0, 297.0),
    "Letter": (215.9, 279.4),
}

_TOLERANCE = 0.05  # mm


class LayoutError(ValueError):
    """Raised when a label sheet definition is invalid."""


@dataclass
class LabelRect:
    """One label on a page, in millimetres from the page's top-left corner."""

    index: int
    col: int
    row: int
    x: float
    y: float
    width: float
    height: float


@dataclass
class Layout:
    id: str
    name: str
    cols: int
    rows: int
    label_width: float
    label_height: float
    page: str = "A4"
    page_width: float | None = None
    page_height: float | None = None
    h_gap: float = 0.0
    v_gap: float = 0.0
    margin_left: float | None = None
    margin_top: float | None = None
    corner_radius: float = 0.0
    padding: float = 3.0
    manufacturer: str = ""
    codes: list[str] = field(default_factory=list)
    builtin: bool = False

    # ---- derived values -------------------------------------------------
    @property
    def page_size(self) -> tuple[float, float]:
        if self.page_width and self.page_height:
            return float(self.page_width), float(self.page_height)
        try:
            return PAGE_SIZES_MM[self.page]
        except KeyError as exc:
            raise LayoutError(f"Unknown page size {self.page!r}") from exc

    @property
    def grid_width(self) -> float:
        return self.cols * self.label_width + (self.cols - 1) * self.h_gap

    @property
    def grid_height(self) -> float:
        return self.rows * self.label_height + (self.rows - 1) * self.v_gap

    @property
    def left(self) -> float:
        if self.margin_left is not None:
            return float(self.margin_left)
        return (self.page_size[0] - self.grid_width) / 2

    @property
    def top(self) -> float:
        if self.margin_top is not None:
            return float(self.margin_top)
        return (self.page_size[1] - self.grid_height) / 2

    @property
    def per_page(self) -> int:
        return self.cols * self.rows

    # ---- validation / geometry -------------------------------------------
    def validate(self) -> None:
        if not self.id or not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,63}", self.id):
            raise LayoutError("id must be 1–64 chars of a-z, 0-9, '-' or '_'")
        if not self.name.strip():
            raise LayoutError("name is required")
        if not (1 <= self.cols <= 20 and 1 <= self.rows <= 40):
            raise LayoutError("cols must be 1–20 and rows 1–40")
        if self.label_width <= 0 or self.label_height <= 0:
            raise LayoutError("label size must be positive")
        if self.h_gap < 0 or self.v_gap < 0 or self.padding < 0 or self.corner_radius < 0:
            raise LayoutError("gaps, padding and corner radius must not be negative")
        if self.padding * 2 >= min(self.label_width, self.label_height):
            raise LayoutError("padding leaves no room for text")
        pw, ph = self.page_size
        if self.grid_width > pw + _TOLERANCE:
            raise LayoutError(f"labels are {self.grid_width:.1f} mm wide but the page is {pw:.1f} mm")
        if self.grid_height > ph + _TOLERANCE:
            raise LayoutError(f"labels are {self.grid_height:.1f} mm tall but the page is {ph:.1f} mm")
        if self.left < -_TOLERANCE or self.top < -_TOLERANCE:
            raise LayoutError("margins must not be negative")
        if self.left + self.grid_width > pw + _TOLERANCE:
            raise LayoutError(
                f"labels are {self.left + self.grid_width:.1f} mm wide but the page is {pw:.1f} mm"
            )
        if self.top + self.grid_height > ph + _TOLERANCE:
            raise LayoutError(
                f"labels are {self.top + self.grid_height:.1f} mm tall but the page is {ph:.1f} mm"
            )

    def label_rects(self) -> list[LabelRect]:
        """Labels of one page, row by row (left→right, top→bottom)."""
        rects = []
        for row in range(self.rows):
            for col in range(self.cols):
                rects.append(
                    LabelRect(
                        index=row * self.cols + col,
                        col=col,
                        row=row,
                        x=self.left + col * (self.label_width + self.h_gap),
                        y=self.top + row * (self.label_height + self.v_gap),
                        width=self.label_width,
                        height=self.label_height,
                    )
                )
        return rects

    def to_dict(self, with_geometry: bool = False) -> dict:
        data = asdict(self)
        if with_geometry:
            pw, ph = self.page_size
            data["geometry"] = {
                "page_width": pw,
                "page_height": ph,
                "left": round(self.left, 3),
                "top": round(self.top, 3),
                "per_page": self.per_page,
                "labels": [asdict(r) for r in self.label_rects()],
            }
        return data

    @classmethod
    def from_dict(cls, data: dict, builtin: bool = False) -> "Layout":
        known = set(cls.__dataclass_fields__)
        values = {k: v for k, v in data.items() if k in known}
        values["builtin"] = builtin
        values["codes"] = [str(c) for c in values.get("codes") or []]
        for key in ("cols", "rows"):
            if key in values:
                values[key] = int(values[key])
        for key in ("label_width", "label_height", "h_gap", "v_gap", "corner_radius", "padding"):
            if key in values and values[key] is not None:
                values[key] = float(values[key])
        for key in ("margin_left", "margin_top", "page_width", "page_height"):
            if values.get(key) in ("", None):
                values[key] = None
            elif key in values:
                values[key] = float(values[key])
        try:
            layout = cls(**values)
        except TypeError as exc:
            raise LayoutError(f"invalid layout: {exc}") from exc
        return layout


# ---------------------------------------------------------------------------
# Storage
# ---------------------------------------------------------------------------

def _load_builtin_doc() -> dict:
    text = resources.files("postaddrprinter.data").joinpath("presets.yaml").read_text("utf-8")
    return yaml.safe_load(text)


def builtin_presets() -> list[Layout]:
    doc = _load_builtin_doc()
    return [Layout.from_dict(p, builtin=True) for p in doc["presets"]]


def builtin_default_id() -> str:
    return _load_builtin_doc().get("default", "avery-l7160")


def _custom_path() -> Path:
    return config_dir() / "layouts.yaml"


def custom_layouts() -> list[Layout]:
    path = _custom_path()
    if not path.exists():
        return []
    doc = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    return [Layout.from_dict(p) for p in doc.get("layouts", [])]


def _write_custom(layouts: list[Layout]) -> None:
    items = []
    for layout in layouts:
        d = asdict(layout)
        d.pop("builtin", None)
        items.append(d)
    path = _custom_path()
    tmp = path.with_suffix(".tmp")
    tmp.write_text(yaml.safe_dump({"layouts": items}, allow_unicode=True, sort_keys=False), "utf-8")
    tmp.replace(path)


def all_layouts() -> list[Layout]:
    return builtin_presets() + custom_layouts()


def get_layout(layout_id: str) -> Layout:
    for layout in all_layouts():
        if layout.id == layout_id:
            return layout
    raise LayoutError(f"Unknown label sheet {layout_id!r}")


def save_custom_layout(layout: Layout) -> Layout:
    layout.builtin = False
    layout.validate()
    if any(p.id == layout.id for p in builtin_presets()):
        raise LayoutError("id collides with a built-in preset; choose another")
    layouts = [l for l in custom_layouts() if l.id != layout.id]
    layouts.append(layout)
    _write_custom(layouts)
    return layout


def delete_custom_layout(layout_id: str) -> bool:
    layouts = custom_layouts()
    remaining = [l for l in layouts if l.id != layout_id]
    if len(remaining) == len(layouts):
        return False
    _write_custom(remaining)
    return True


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return (slug or "sheet")[:56]

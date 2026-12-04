import pytest

from postaddrprinter.core import layouts as L


def test_all_builtin_presets_are_valid_and_unique():
    presets = L.builtin_presets()
    assert len(presets) >= 15
    ids = [p.id for p in presets]
    assert len(ids) == len(set(ids))
    for p in presets:
        p.validate()


def test_default_is_users_sheet():
    default = L.get_layout(L.builtin_default_id())
    assert (default.cols, default.rows, default.label_width, default.label_height) == (3, 8, 70, 36)
    assert default.top == pytest.approx(4.5)
    assert default.left == pytest.approx(0)


def test_l7160_matches_avery_spec():
    p = L.get_layout("avery-l7160")
    assert p.top == pytest.approx(15.15)
    assert p.left == pytest.approx(7.21, abs=0.01)
    rects = p.label_rects()
    assert len(rects) == 21
    assert rects[1].x - rects[0].x == pytest.approx(66.04)
    assert rects[3].y - rects[0].y == pytest.approx(38.1)
    assert (rects[4].col, rects[4].row) == (1, 1)


def test_letter_5160_matches_spec():
    p = L.get_layout("avery-5160")
    assert p.left == pytest.approx(4.7625, abs=0.01)  # 3/16 in


def test_oversized_layout_is_rejected():
    bad = L.Layout(id="bad", name="Bad", cols=3, rows=8, label_width=75, label_height=36)
    with pytest.raises(L.LayoutError, match="wide"):
        bad.validate()


def test_explicit_margin_overflow_is_rejected():
    bad = L.Layout(id="bad", name="Bad", cols=1, rows=1, label_width=100, label_height=50,
                   margin_left=150)
    with pytest.raises(L.LayoutError):
        bad.validate()


def test_custom_layout_crud(isolated_config):
    lay = L.Layout(id="office", name="Office", cols=2, rows=5, label_width=100, label_height=50)
    L.save_custom_layout(lay)
    assert L.get_layout("office").name == "Office"
    assert not L.get_layout("office").builtin
    lay.name = "Office 2"
    L.save_custom_layout(lay)
    assert [l.name for l in L.custom_layouts()] == ["Office 2"]
    assert L.delete_custom_layout("office")
    assert not L.delete_custom_layout("office")
    with pytest.raises(L.LayoutError):
        L.get_layout("office")


def test_custom_cannot_shadow_builtin():
    lay = L.Layout(id="avery-l7160", name="x", cols=1, rows=1, label_width=10, label_height=10)
    with pytest.raises(L.LayoutError, match="built-in"):
        L.save_custom_layout(lay)


def test_from_dict_coerces_web_input():
    lay = L.Layout.from_dict({"id": "a", "name": "A", "cols": "3", "rows": "7",
                              "label_width": "63.5", "label_height": "38.1",
                              "margin_left": "", "builtin": True})
    assert lay.cols == 3 and lay.margin_left is None and lay.label_width == 63.5


def test_geometry_dict():
    d = L.get_layout("avery-l7160").to_dict(with_geometry=True)
    assert d["geometry"]["per_page"] == 21
    assert len(d["geometry"]["labels"]) == 21

"""Domain models."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field


@dataclass
class Address:
    """A postal address for one recipient.

    ``lines`` is optional: when set (e.g. edited by hand in the UI) it is
    printed as-is instead of being formatted from the structured fields.
    """

    name: str = ""
    street: str = ""
    extended: str = ""
    po_box: str = ""
    postal_code: str = ""
    city: str = ""
    region: str = ""
    country: str = ""
    country_code: str = ""
    lines: list[str] = field(default_factory=list)
    source_id: str = ""

    def to_dict(self) -> dict:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict) -> "Address":
        known = {f for f in cls.__dataclass_fields__}
        values = {k: v for k, v in data.items() if k in known and v is not None}
        if "lines" in values:
            values["lines"] = [str(x) for x in values["lines"] if str(x).strip()]
        return cls(**values)

    def has_postal_data(self) -> bool:
        return bool(self.lines or self.street or self.po_box or self.postal_code or self.city)

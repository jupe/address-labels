"""Turn an :class:`Address` into the lines printed on a label."""

from __future__ import annotations

from .models import Address

# Countries where the postal code comes *after* the city ("City REGION CODE").
_CODE_AFTER_CITY = {"US", "CA", "AU", "GB", "IE", "NZ"}

# A few common country names → ISO code, for addresses that only carry a name.
_COUNTRY_NAMES = {
    "suomi": "FI",
    "finland": "FI",
    "ruotsi": "SE",
    "sweden": "SE",
    "sverige": "SE",
    "norja": "NO",
    "norway": "NO",
    "norge": "NO",
    "tanska": "DK",
    "denmark": "DK",
    "danmark": "DK",
    "viro": "EE",
    "estonia": "EE",
    "eesti": "EE",
    "saksa": "DE",
    "germany": "DE",
    "deutschland": "DE",
    "united states": "US",
    "usa": "US",
    "united kingdom": "GB",
    "uk": "GB",
}


def country_code_of(address: Address) -> str:
    if address.country_code:
        return address.country_code.strip().upper()
    return _COUNTRY_NAMES.get(address.country.strip().lower(), "")


def is_domestic(address: Address, home_country: str) -> bool:
    code = country_code_of(address)
    if code:
        return code == home_country.upper()
    # No country information at all → assume domestic.
    return not address.country.strip()


def format_address(address: Address, home_country: str = "FI") -> list[str]:
    """Return the label lines for ``address``.

    Hand-edited ``lines`` win. Otherwise the structured fields are laid out
    following the destination country's convention; the country line is
    added (in capitals, as postal services recommend) only for foreign mail.
    """
    if address.lines:
        return [line for line in address.lines if line.strip()]

    lines: list[str] = []
    if address.name.strip():
        lines.append(address.name.strip())
    for part in (address.street, address.extended, address.po_box):
        for sub in part.splitlines():
            if sub.strip():
                lines.append(sub.strip())

    code = country_code_of(address)
    domestic = is_domestic(address, home_country)
    postal = address.postal_code.strip()
    city = address.city.strip()
    region = address.region.strip()

    if code in _CODE_AFTER_CITY:
        city_part = ", ".join(p for p in (city, region) if p)
        locality = " ".join(p for p in (city_part, postal) if p)
    else:
        # Nordic/European style: "00100 HELSINKI" (Posti recommends capitals).
        city_txt = city.upper() if code in ("FI", "") or domestic else city
        locality = " ".join(p for p in (postal, city_txt) if p)
        if region and code not in ("FI", "SE", "NO", "DK", "EE", "DE"):
            locality = f"{locality}, {region}" if locality else region
    if locality:
        lines.append(locality)

    if not domestic:
        country = address.country.strip() or code
        if country:
            lines.append(country.upper())
    return lines

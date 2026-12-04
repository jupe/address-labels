from postaddrprinter.core.formatting import format_address
from postaddrprinter.core.models import Address


def test_finnish_domestic_address():
    a = Address(name="Matti Meikäläinen", street="Esimerkkikatu 1 A 2",
                postal_code="00100", city="Helsinki", country="Suomi")
    assert format_address(a) == ["Matti Meikäläinen", "Esimerkkikatu 1 A 2", "00100 HELSINKI"]


def test_missing_country_is_domestic():
    a = Address(name="A", street="Katu 1", postal_code="33100", city="Tampere")
    assert format_address(a)[-1] == "33100 TAMPERE"


def test_foreign_address_gets_country_line():
    a = Address(name="Anna Svensson", street="Storgatan 5", postal_code="111 22",
                city="Stockholm", country="Sweden", country_code="se")
    assert format_address(a) == ["Anna Svensson", "Storgatan 5", "111 22 Stockholm", "SWEDEN"]


def test_us_style_code_after_city():
    a = Address(name="John Doe", street="1 Main St", city="Springfield", region="IL",
                postal_code="62701", country_code="US", country="United States")
    assert format_address(a) == ["John Doe", "1 Main St", "Springfield, IL 62701", "UNITED STATES"]


def test_manual_lines_override():
    a = Address(name="X", street="Y", lines=["Rivi 1", " ", "Rivi 2"])
    assert format_address(a) == ["Rivi 1", "Rivi 2"]


def test_multiline_street_is_split():
    a = Address(name="B", street="c/o Firma\nKatu 2", postal_code="00200", city="Helsinki")
    assert format_address(a) == ["B", "c/o Firma", "Katu 2", "00200 HELSINKI"]


def test_from_dict_ignores_unknown_keys():
    a = Address.from_dict({"name": "N", "foo": 1, "city": None})
    assert a.name == "N" and a.city == ""

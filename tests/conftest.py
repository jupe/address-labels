import pytest


@pytest.fixture(autouse=True)
def isolated_config(tmp_path, monkeypatch):
    """Never touch the real ~/.config during tests."""
    monkeypatch.setenv("POSTADDRPRINTER_CONFIG_DIR", str(tmp_path / "config"))
    return tmp_path / "config"

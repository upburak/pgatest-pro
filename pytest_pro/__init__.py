"""PGA Test Pro - Programlamaya Giriş ve Algoritma dersi için dinamik ölçme ve değerlendirme sistemi."""
__version__ = "1.1.1"


def create_app(*args, **kwargs):
    from .app import create_app as _create_app
    return _create_app(*args, **kwargs)

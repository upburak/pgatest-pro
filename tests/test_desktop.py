"""Terminalsiz masaüstü modu: kalıcı şifre, çalışan sunucuyu tanıma ve panelden kapatma."""
import socket

from pytest_pro import desktop

from conftest import TEACHER


def test_teacher_key_is_created_once_and_reused(tmp_path):
    path = tmp_path / ".ogretmen-sifresi"
    key = desktop.teacher_key(str(path))
    assert key.isdigit() and len(key) == 6
    assert desktop.teacher_key(str(path)) == key  # her açılışta aynı şifre
    path.write_text("   \n", encoding="utf-8")
    assert desktop.teacher_key(str(path)).isdigit()  # boş dosya yeni şifreyle onarılır


def test_port_state_free_and_busy():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    assert desktop.port_state(port) == "free"
    with socket.socket() as s:  # PGA olmayan bir program portu tutuyor
        s.bind(("127.0.0.1", 0))
        s.listen()
        assert desktop.port_state(s.getsockname()[1]) == "busy"


def test_panel_url_carries_key_in_fragment_only():
    url = desktop.panel_url(5000, "123456")
    assert url == "http://127.0.0.1:5000/ogretmen#sifre=123456"  # parça sunucuya hiç gönderilmez


def test_shutdown_only_in_desktop_mode_and_needs_teacher(app, client):
    assert client.post("/api/kapat", headers=TEACHER).status_code == 404
    assert client.get("/api/info", headers=TEACHER).get_json()["desktop"] is False
    calls = []
    app.extensions["pga_kapat"] = lambda: calls.append(1)
    assert client.post("/api/kapat").status_code == 401
    assert client.get("/api/info", headers=TEACHER).get_json()["desktop"] is True
    assert client.post("/api/kapat", headers=TEACHER).status_code == 200
    assert calls == [1]

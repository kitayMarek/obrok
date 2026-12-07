"""Lokalny serwer aplikacji Obrok. Wyłącza pamięć podręczną przeglądarki, żeby po zmianie plików zawsze ładowała się aktualna wersja."""
import functools, http.server, os, sys

APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'app')

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    print(f'Obrok: http://127.0.0.1:{port}  (Ctrl+C kończy)')
    http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Handler, directory=APP)).serve_forever()

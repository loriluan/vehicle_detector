"""Web server for the vehicle-detector demo."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json
import os
import sys

ROOT    = Path(__file__).resolve().parents[1]
WEB_DIR = ROOT / 'web'
SRC_DIR = ROOT / 'src'

if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))


class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path == '/api/detect-vehicles':
            self._handle_detect()
        else:
            self.send_error(404, 'Not Found')

    def _handle_detect(self):
        length = int(self.headers.get('Content-Length', 0))
        body = json.loads(self.rfile.read(length))
        image_b64 = body.get('image')
        mime  = body.get('mime', 'image/jpeg')
        model = body.get('model', 'qwen-vl-max')

        if not image_b64:
            self._json(400, {'ok': False, 'error': '缺少 image 字段'})
            return

        try:
            from vehicle_detector.detector import count_vehicles
            result = count_vehicles(image_b64, mime=mime, model=model)
            self._json(200, {'ok': True, **result})
        except ValueError as e:
            self._json(200, {'ok': False, 'error': str(e)})
        except Exception as e:
            self._json(500, {'ok': False, 'error': str(e)})

    def _json(self, code, data):
        payload = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', len(payload))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, fmt, *args):
        pass


if __name__ == '__main__':
    if not WEB_DIR.exists():
        print('web directory not found:', WEB_DIR)
        sys.exit(1)

    os.chdir(WEB_DIR)
    port = 8001
    print(f'Serving {WEB_DIR} at http://127.0.0.1:{port}')
    with ThreadingHTTPServer(('0.0.0.0', port), Handler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print('\nShutting down')
            httpd.server_close()

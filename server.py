import http.server
import socketserver
import webbrowser
import socket
import sys

def find_free_port(start_port=8000):
    port = start_port
    while port < 65535:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(('127.0.0.1', port))
                return port
            except OSError:
                port += 1
    raise RuntimeError("No free ports available.")

def main():
    port = 8000
    try:
        # Check if default port 8000 is available
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.bind(('127.0.0.1', port))
    except OSError:
        # If port 8000 is occupied, find another free port
        port = find_free_port(8001)

    url = f"http://127.0.0.1:{port}"
    print("===================================================")
    print("  MEDBILL MEDICAL BILLING APP - LOCAL SERVER")
    print("===================================================")
    print(f"Server is starting on: {url}")
    print("To stop the server, press Ctrl+C or close this window.")
    print("===================================================")

    # Open the browser to the app
    webbrowser.open(url)

    # Start the server
    handler = http.server.SimpleHTTPRequestHandler
    
    # Configure server to allow binding reuse
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', port), handler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped. Goodbye!")
            sys.exit(0)

if __name__ == '__main__':
    main()

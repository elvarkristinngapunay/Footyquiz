import http.server, os, sys
os.chdir('/Users/elvarkristinngapunay/Desktop/Footyquiz')
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8791
http.server.test(HandlerClass=http.server.SimpleHTTPRequestHandler, port=port)

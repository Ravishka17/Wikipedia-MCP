#!/bin/bash
# Wikipedia MCP Server - MCP 2026-07-28 (stateless) endpoint tests
#
# Usage:
#   SERVER_URL=https://your-app.vercel.app ./test_mcp_2026.sh
#   (defaults to http://localhost:8000; run `npm run dev` first for local tests)
#
# No credentials are needed. tools/call uses list_supported_countries so the
# test does not depend on Wikipedia being reachable from the server.

SERVER_URL="${SERVER_URL:-http://localhost:8000}"
MCP_ENDPOINT="${SERVER_URL}/mcp"
VERSION="2026-07-28"
META="\"_meta\":{\"io.modelcontextprotocol/protocolVersion\":\"$VERSION\",\"io.modelcontextprotocol/clientInfo\":{\"name\":\"test\",\"version\":\"1.0.0\"},\"io.modelcontextprotocol/clientCapabilities\":{}}"

GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

failures=0

# post <name> <expected HTTP status> <expected substring> <Mcp-Method> <Mcp-Name or ""> <body> [version header]
post() {
  local name="$1" status="$2" needle="$3" method="$4" mname="$5" body="$6" vheader="${7:-$VERSION}"
  local headers=(-H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -H "MCP-Protocol-Version: $vheader")
  [ -n "$method" ] && headers+=(-H "Mcp-Method: $method")
  [ -n "$mname" ] && headers+=(-H "Mcp-Name: $mname")

  local out
  out=$(curl -s -w "\n%{http_code}" -X POST "$MCP_ENDPOINT" "${headers[@]}" -d "$body")
  local code="${out##*$'\n'}"
  local text="${out%$'\n'*}"

  echo -n "$name... "
  if [ "$code" = "$status" ] && echo "$text" | grep -q -e "$needle"; then
    echo -e "${GREEN}OK${NC}"
  else
    echo -e "${RED}FAILED${NC} (HTTP $code)"
    echo "  $text"
    failures=$((failures + 1))
  fi
}

echo "Testing $MCP_ENDPOINT (protocol $VERSION)"
echo ""

post "server/discover" 200 '"supportedVersions"' "server/discover" "" \
  "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"server/discover\",\"params\":{$META}}"

post "tools/list (resultType + ttlMs)" 200 '"ttlMs"' "tools/list" "" \
  "{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/list\",\"params\":{$META}}"

post "tools/list includes multi_search_wikipedia" 200 'multi_search_wikipedia' "tools/list" "" \
  "{\"jsonrpc\":\"2.0\",\"id\":3,\"method\":\"tools/list\",\"params\":{$META}}"

post "tools/call list_supported_countries" 200 '"resultType":"complete"' "tools/call" "list_supported_countries" \
  "{\"jsonrpc\":\"2.0\",\"id\":4,\"method\":\"tools/call\",\"params\":{\"name\":\"list_supported_countries\",\"arguments\":{},$META}}"

post "prompts/list" 200 'wikipedia_usage_guide' "prompts/list" "" \
  "{\"jsonrpc\":\"2.0\",\"id\":5,\"method\":\"prompts/list\",\"params\":{$META}}"

post "prompts/get wikipedia_usage_guide" 200 'Wikipedia MCP Usage Guide' "prompts/get" "wikipedia_usage_guide" \
  "{\"jsonrpc\":\"2.0\",\"id\":6,\"method\":\"prompts/get\",\"params\":{\"name\":\"wikipedia_usage_guide\",$META}}"

echo ""
echo "Legacy (2025-era initialize) client"

post "initialize (legacy, stateless)" 200 '"serverInfo"' "" "" \
  "{\"jsonrpc\":\"2.0\",\"id\":7,\"method\":\"initialize\",\"params\":{\"protocolVersion\":\"2025-03-26\",\"capabilities\":{},\"clientInfo\":{\"name\":\"legacy-test\",\"version\":\"1.0.0\"}}}" \
  "2025-03-26"

echo ""
echo "Negative tests"

post "Mcp-Method mismatch -> -32020" 400 '-32020' "tools/call" "" \
  "{\"jsonrpc\":\"2.0\",\"id\":8,\"method\":\"tools/list\",\"params\":{$META}}"

post "Mcp-Name mismatch -> -32020" 400 '-32020' "tools/call" "wrong_name" \
  "{\"jsonrpc\":\"2.0\",\"id\":9,\"method\":\"tools/call\",\"params\":{\"name\":\"list_supported_countries\",\"arguments\":{},$META}}"

post "Unsupported version -> -32022" 400 '-32022' "tools/list" "" \
  "{\"jsonrpc\":\"2.0\",\"id\":10,\"method\":\"tools/list\",\"params\":{\"_meta\":{\"io.modelcontextprotocol/protocolVersion\":\"2099-01-01\",\"io.modelcontextprotocol/clientCapabilities\":{}}}}" \
  "2099-01-01"

post "Missing clientCapabilities -> -32602" 400 '-32602' "tools/list" "" \
  "{\"jsonrpc\":\"2.0\",\"id\":11,\"method\":\"tools/list\",\"params\":{\"_meta\":{\"io.modelcontextprotocol/protocolVersion\":\"$VERSION\"}}}"

post "Unknown method -> 404 / -32601" 404 '-32601' "nope/nothing" "" \
  "{\"jsonrpc\":\"2.0\",\"id\":12,\"method\":\"nope/nothing\",\"params\":{$META}}"

# Zod input validation still applies: 21 searches exceeds the max of 20.
SEARCHES=$(printf '{"query":"x"},%.0s' {1..21}); SEARCHES="[${SEARCHES%,}]"
post "multi_search >20 searches rejected by schema" 200 'isError\|-32602\|Invalid\|too_big\|error' "tools/call" "multi_search_wikipedia" \
  "{\"jsonrpc\":\"2.0\",\"id\":13,\"method\":\"tools/call\",\"params\":{\"name\":\"multi_search_wikipedia\",\"arguments\":{\"searches\":$SEARCHES},$META}}"

echo -n "GET with Accept: text/event-stream -> 405... "
code=$(curl -s -o /dev/null -w "%{http_code}" -H "Accept: text/event-stream" "$MCP_ENDPOINT")
if [ "$code" = "405" ]; then echo -e "${GREEN}OK${NC}"; else echo -e "${RED}FAILED${NC} (HTTP $code)"; failures=$((failures + 1)); fi

echo -n "Plain GET -> status document... "
out=$(curl -s -w "\n%{http_code}" "$MCP_ENDPOINT")
if [ "${out##*$'\n'}" = "200" ] && echo "$out" | grep -q "MCP endpoint active"; then echo -e "${GREEN}OK${NC}"; else echo -e "${RED}FAILED${NC}"; echo "  $out"; failures=$((failures + 1)); fi

echo -n "DELETE -> 405... "
code=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE "$MCP_ENDPOINT")
if [ "$code" = "405" ]; then echo -e "${GREEN}OK${NC}"; else echo -e "${RED}FAILED${NC} (HTTP $code)"; failures=$((failures + 1)); fi

echo ""
if [ $failures -eq 0 ]; then
  echo -e "${GREEN}All tests passed!${NC}"
  exit 0
else
  echo -e "${RED}$failures test(s) failed${NC}"
  exit 1
fi

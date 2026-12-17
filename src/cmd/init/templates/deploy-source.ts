/**
 * init 生成的 deploy.sh。
 * 脚本按行写在模板字符串里，输出文字用 $tr，跟随 dweb 当前语言。
 * 注释不写入生成结果。
 */

import { $tr } from "../../../utils/i18n.ts";

/** 生成 deploy.sh 内容 */
export function getDeployShSource(): string {
  return `#!/usr/bin/env bash

set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

DEPLOY_DIR="$ROOT/runtime/deploy"
STATE_FILE="$DEPLOY_DIR/state.tsv"
LOG_FILE="$DEPLOY_DIR/deploy.log"
LOCK_FILE="$DEPLOY_DIR/deploy.lock"
MAX_PASSES=3
MONGO_WAIT_SECONDS=90

ENV_TYPE="\${DEPLOY_ENV:-\${UPGRADE_ENV:-}}"
DRY_RUN=0
HOOK=0
INSTALL_HOOK=0
FORCE_ALL=0
FORCE_LIST=""
ONLY_LIST=""
COMPOSE_FILE=""
COMPOSE_OVERRIDE=""
WORK=""
HOLDING_LOCK=0
COMPOSE_MONGO_PW_PLACEHOLDER="__compose_interpolate_only__"
COMPOSE_MONGO_PW_USING_PLACEHOLDER=0

usage() {
  cat <<'EOF'
${$tr("init.deploy.m000")}
${$tr("init.deploy.m001")}
${$tr("init.deploy.m002")}
${$tr("init.deploy.m003")}

${$tr("init.deploy.m004")}
${$tr("init.deploy.m005")}
${$tr("init.deploy.m006")}
${$tr("init.deploy.m007")}

${$tr("init.deploy.m008")}
${$tr("init.deploy.m009")}
${$tr("init.deploy.m010")}
${$tr("init.deploy.m011")}
${$tr("init.deploy.m012")}
${$tr("init.deploy.m013")}
${$tr("init.deploy.m014")}
${$tr("init.deploy.m015")}
${$tr("init.deploy.m016")}
${$tr("init.deploy.m017")}
${$tr("init.deploy.m018")}
${$tr("init.deploy.m019")}

${$tr("init.deploy.m020")}
${$tr("init.deploy.m021")}
${$tr("init.deploy.m022")}
${$tr("init.deploy.m023")}
${$tr("init.deploy.m024")}
${$tr("init.deploy.m025")}
${$tr("init.deploy.m026")}
${$tr("init.deploy.m027")}
${$tr("init.deploy.m028")}
${$tr("init.deploy.m029")}
${$tr("init.deploy.m030")}
${$tr("init.deploy.m031")}
${$tr("init.deploy.m032")}
${$tr("init.deploy.m033")}
${$tr("init.deploy.m034")}
${$tr("init.deploy.m035")}
${$tr("init.deploy.m036")}
${$tr("init.deploy.m037")}
${$tr("init.deploy.m038")}


${$tr("init.deploy.m039")}
${$tr("init.deploy.m040")}

${$tr("init.deploy.m041")}
  ./deploy.sh
  ./deploy.sh --test
  ./deploy.sh --dev
  ./deploy.sh --dry-run
  ./deploy.sh backend
  ./deploy.sh -f backend
  ./deploy.sh list
  ./deploy.sh -t ps
  ./deploy.sh start nginx
  ./deploy.sh -t start all
EOF
}

log() {
  local ts msg
  ts="$(date '+%Y-%m-%d %H:%M:%S %z')"
  msg="[$ts] $*"
  printf '%s\\n' "$msg" >&2
  if [[ -n "\${LOG_FILE:-}" && -d "$(dirname "$LOG_FILE")" && "$DRY_RUN" -eq 0 ]]; then
    printf '%s\\n' "$msg" >> "$LOG_FILE"
  fi
}

die() {
${$tr("init.deploy.m042")}
  exit 1
}

is_skipped_hash_file() {
  case "$(basename "$1")" in
    .gitkeep|keyfile) return 0 ;;
  esac
  return 1
}

sha256_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  else
    shasum -a 256 "$1" | awk '{print $1}'
  fi
}

sha256_stdin() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum | awk '{print $1}'
  else
    shasum -a 256 | awk '{print $1}'
  fi
}

hash_path_lines() {
  local p rel
  for p in "$@"; do
    [[ -e "$p" ]] || continue
    if [[ -d "$p" ]]; then
      while IFS= read -r rel; do
        [[ -z "$rel" ]] && continue
        is_skipped_hash_file "$rel" && continue
        printf '%s %s\\n' "$(sha256_file "$p/$rel")" "$p/$rel"
      done < <(cd "$p" && find . -type f | sed 's|^\\./||' | LC_ALL=C sort)
    elif [[ -f "$p" ]]; then
      is_skipped_hash_file "$p" && continue
      printf '%s %s\\n' "$(sha256_file "$p")" "$p"
    fi
  done
}

hash_from_lines_file() {
  local file="$1"
  if [[ ! -s "$file" ]]; then
    printf '%s\\n' "empty"
    return 0
  fi
  LC_ALL=C sort -k2,2 "$file" | sha256_stdin
}

hash_paths() {
  local tmp
  tmp="$(mktemp "\${TMPDIR:-/tmp}/deploy-hash.XXXXXX")"
  hash_path_lines "$@" > "$tmp"
  hash_from_lines_file "$tmp"
  rm -f "$tmp"
}

should_force() {
  local name="$1"
  [[ "$FORCE_ALL" -eq 1 ]] && return 0
  [[ -z "$FORCE_LIST" ]] && return 1
  case " $FORCE_LIST " in
    *" $name "*) return 0 ;;
  esac
  return 1
}

compose_file_requires_mongo_password() {
  [[ -n "\${COMPOSE_FILE:-}" && -f "$COMPOSE_FILE" ]] || return 1
  grep -Fq '\${MONGO_INITDB_ROOT_PASSWORD:?' "$COMPOSE_FILE" 2>/dev/null && return 0
  grep -Fq '\${MONGO_INITDB_ROOT_PASSWORD?' "$COMPOSE_FILE" 2>/dev/null
}

dotenv_has_mongo_password() {
  [[ -f "$ROOT/.env" ]] || return 1
  python3 - "$ROOT/.env" <<'PY'
import sys
text = open(sys.argv[1], encoding="utf-8", errors="replace").read().splitlines()
for line in text:
    s = line.strip()
    if not s or s.startswith("#"):
        continue
    if s.startswith("MONGO_INITDB_ROOT_PASSWORD="):
        v = s.split("=", 1)[1].strip().strip(chr(34) + chr(39)).strip()
        raise SystemExit(0 if v else 1)
raise SystemExit(1)
PY
}

ensure_compose_interpolation_env() {
  if [[ -n "\${MONGO_INITDB_ROOT_PASSWORD:-}" && "\${MONGO_INITDB_ROOT_PASSWORD}" != "$COMPOSE_MONGO_PW_PLACEHOLDER" ]]; then
    COMPOSE_MONGO_PW_USING_PLACEHOLDER=0
    return 0
  fi
  if dotenv_has_mongo_password; then
    if [[ "\${MONGO_INITDB_ROOT_PASSWORD:-}" == "$COMPOSE_MONGO_PW_PLACEHOLDER" ]]; then
      unset MONGO_INITDB_ROOT_PASSWORD
    fi
    COMPOSE_MONGO_PW_USING_PLACEHOLDER=0
    return 0
  fi
  if compose_file_requires_mongo_password; then
    export MONGO_INITDB_ROOT_PASSWORD="$COMPOSE_MONGO_PW_PLACEHOLDER"
    COMPOSE_MONGO_PW_USING_PLACEHOLDER=1
  fi
}

require_real_mongo_password() {
  if [[ -n "\${MONGO_INITDB_ROOT_PASSWORD:-}" && "\${MONGO_INITDB_ROOT_PASSWORD}" != "$COMPOSE_MONGO_PW_PLACEHOLDER" ]]; then
    return 0
  fi
  if dotenv_has_mongo_password; then
    if [[ "\${MONGO_INITDB_ROOT_PASSWORD:-}" == "$COMPOSE_MONGO_PW_PLACEHOLDER" ]]; then
      unset MONGO_INITDB_ROOT_PASSWORD
      COMPOSE_MONGO_PW_USING_PLACEHOLDER=0
    fi
    return 0
  fi
  ${$tr("init.deploy.m254")}
}

coturn_conf_path() {
  case "$(basename "\${COMPOSE_FILE:-}")" in
    docker-compose.dev.yml) printf '%s\\n' "runtime/turn/turnserver.dev.conf" ;;
    docker-compose.test.yml) printf '%s\\n' "runtime/turn/turnserver.test.conf" ;;
    *) printf '%s\\n' "runtime/turn/turnserver.conf" ;;
  esac
}

compose() {
  ensure_compose_interpolation_env
  if [[ -n "\${COMPOSE_OVERRIDE:-}" ]]; then
    docker compose -f "$COMPOSE_FILE" -f "$COMPOSE_OVERRIDE" "$@"
  else
    docker compose -f "$COMPOSE_FILE" "$@"
  fi
}

compose_files_label() {
  if [[ -n "\${COMPOSE_OVERRIDE:-}" ]]; then
    printf '%s + %s' "$(basename "$COMPOSE_FILE")" "$(basename "$COMPOSE_OVERRIDE")"
  else
    printf '%s' "$(basename "$COMPOSE_FILE")"
  fi
}

parse_args() {
  local expect_force_names=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      -d|--dev) ENV_TYPE="dev"; expect_force_names=0; shift ;;
      -t|--test) ENV_TYPE="test"; expect_force_names=0; shift ;;
      -p|--prod) ENV_TYPE="prod"; expect_force_names=0; shift ;;
      --dry-run) DRY_RUN=1; expect_force_names=0; shift ;;
      --hook) HOOK=1; expect_force_names=0; shift ;;
      --install-hook) INSTALL_HOOK=1; expect_force_names=0; shift ;;
      -h|--help) usage; exit 0 ;;
      -f|--force)
        expect_force_names=1
        shift
        if [[ $# -eq 0 || "$1" == -* ]]; then
          FORCE_ALL=1
        fi
        ;;
      --)
        shift
        while [[ $# -gt 0 ]]; do
          FORCE_LIST="$FORCE_LIST $1"
          FORCE_ALL=0
          shift
        done
        ;;
      -*)
${$tr("init.deploy.m043")}
        ;;
      *)
        if [[ "$expect_force_names" -eq 1 ]]; then
          FORCE_LIST="$FORCE_LIST $1"
          FORCE_ALL=0
          shift
        else
          ONLY_LIST="$ONLY_LIST $1"
          shift
        fi
        ;;
    esac
  done
  FORCE_LIST="$(printf '%s' "$FORCE_LIST" | awk '{$1=$1; print}')"
  ONLY_LIST="$(printf '%s' "$ONLY_LIST" | awk '{$1=$1; print}')"
}

resolve_compose() {
  local file="" override=""
  case "$ENV_TYPE" in
    dev) file="docker-compose.dev.yml" ;;
    test)
      file="docker-compose.test.yml"
      ;;
    prod)
      if [[ -f "$ROOT/docker-compose.prod.yml" ]]; then
        file="docker-compose.prod.yml"
      else
        file="docker-compose.yml"
      fi
      ;;
    "")
      for file in docker-compose.yml docker-compose.dev.yml docker-compose.prod.yml; do
        [[ -f "$ROOT/$file" ]] && break
        file=""
      done
      ;;
    *)
      file="docker-compose.\${ENV_TYPE}.yml"
      ;;
  esac
${$tr("init.deploy.m044")}
  COMPOSE_FILE="$ROOT/$file"
  COMPOSE_OVERRIDE=""
  if [[ -n "$override" ]]; then
${$tr("init.deploy.m045")}
    COMPOSE_OVERRIDE="$ROOT/$override"
  fi
${$tr("init.deploy.m046")}
}

classify_kind() {
  local name="$1" cmd="$2" image="$3" kind_label="$4"
  case "$kind_label" in
    web|static|console|nginx|mongo|coturn|mediamtx) printf '%s\\n' "$kind_label"; return 0 ;;
    skip) printf '%s\\n' "skip"; return 0 ;;
  esac
  case "$name" in
    nginx) printf '%s\\n' "nginx"; return 0 ;;
    mongo|mongodb) printf '%s\\n' "mongo"; return 0 ;;
    coturn) printf '%s\\n' "coturn"; return 0 ;;
    mediamtx) printf '%s\\n' "mediamtx"; return 0 ;;
    certbot) printf '%s\\n' "skip"; return 0 ;;
  esac
  case "$image" in
    nginx|nginx:*|*/nginx|*/nginx:*) printf '%s\\n' "nginx"; return 0 ;;
    mongo|mongo:*|*/mongo|*/mongo:*) printf '%s\\n' "mongo"; return 0 ;;
    coturn|coturn:*|*/coturn|*/coturn:*) printf '%s\\n' "coturn"; return 0 ;;
    mediamtx|mediamtx:*|*/mediamtx|*/mediamtx:*|bluenviron/mediamtx*) printf '%s\\n' "mediamtx"; return 0 ;;
  esac
  if [[ "$cmd" == *"dist/"*"/server.js"* || "$cmd" == *"dist/"*"/server.ts"* || "$cmd" == *"dist/server.js"* || "$cmd" == *"dist/server.ts"* ]]; then
    printf '%s\\n' "web"
    return 0
  fi
  if [[ "$cmd" == *"console/cli.ts"* ]]; then
    printf '%s\\n' "console"
    return 0
  fi
  if [[ "$cmd" == *"scripts/serve-"* ]]; then
    printf '%s\\n' "static"
    return 0
  fi
  printf '%s\\n' "skip"
}

dist_from_command() {
  local name="$1" cmd="$2"
  if [[ "$cmd" =~ dist/([A-Za-z0-9_.-]+)/ ]]; then
    printf '%s\\n' "dist/\${BASH_REMATCH[1]}"
  elif [[ "$cmd" == *"dist/server.js"* || "$cmd" == *"dist/server.ts"* ]]; then
    printf '%s\\n' "dist"
  else
    printf '%s\\n' "dist/$name"
  fi
}

task_defined() {
  local file="$1" task="$2"
  [[ -f "$file" ]] && grep -Eq "\\"\${task}\\"[[:space:]]*:" "$file" 2>/dev/null
}

build_task_for() {
  local name="$1"
  if task_defined "$ROOT/deno.json" "build:\${name}" || task_defined "$ROOT/package.json" "build:\${name}"; then
    printf '%s\\n' "build:\${name}"
  elif task_defined "$ROOT/deno.json" "build" || task_defined "$ROOT/package.json" "build"; then
    printf '%s\\n' "build"
  fi
}

run_build_task() {
  local task="$1"
  if task_defined "$ROOT/deno.json" "$task"; then
    deno task "$task"
  elif task_defined "$ROOT/package.json" "$task"; then
    bun run "$task"
  else
    return 1
  fi
}

discover_services() {
  local raw="$WORK/compose-services.tsv"
  : > "$raw"

  ensure_compose_interpolation_env
  if docker compose -f "$COMPOSE_FILE" config --format json > "$WORK/compose.json" 2>"$WORK/compose.err"; then
    python3 - "$WORK/compose.json" "$raw" <<'PY'
import json,sys
src, dest = sys.argv[1], sys.argv[2]
doc=json.load(open(src))
rows=[]
for name, svc in (doc.get("services") or {}).items():
    cmd=svc.get("command") or ""
    if isinstance(cmd, list):
        cmd=" ".join(str(x) for x in cmd)
    labels=svc.get("labels") or {}
    if not isinstance(labels, dict):
        d={}
        if isinstance(labels, list):
            for item in labels:
                if isinstance(item, str) and "=" in item:
                    k,v=item.split("=",1)
                    d[k]=v
        labels=d
    image=svc.get("image") or ""
    build="1" if svc.get("build") else "0"
    def clean(s):
        return str(s).replace("\\t"," ").replace("\\n"," ").replace("|","/")
    kind=labels.get("dreamer.upgrade.kind","")
    paths=labels.get("dreamer.upgrade.paths","")
    rows.append("\\t".join(clean(x) for x in [name, cmd, image, kind, paths, build]))
open(dest,"w").write("\\n".join(rows)+("\\n" if rows else ""))
PY
  else
${$tr("init.deploy.m047")}
    : > "$WORK/compose.json"
    python3 - "$COMPOSE_FILE" "$raw" <<'PY'
import re,sys
text=open(sys.argv[1]).read().splitlines()
out=open(sys.argv[2],"w")
section=None
name=None
cmd=""
image=""
build="0"
kind=""
paths=""
def flush():
    if name:
        out.write("\\t".join([name, cmd, image, kind, paths, build])+"\\n")
for line in text:
    if re.match(r"^[A-Za-z0-9_.-]+:\\s*$", line):
        flush()
        section=line.split(":",1)[0]
        name=None
        continue
    if section!="services":
        continue
    m=re.match(r"^  ([A-Za-z0-9_.-]+):\\s*$", line)
    if m:
        flush()
        name=m.group(1)
        cmd=""; image=""; build="0"; kind=""; paths=""
        continue
    if name is None:
        continue
    if re.match(r"^    build:", line):
        build="1"
    m=re.match(r"^    image:\\s*['\\"]?([^'\\"]+)['\\"]?\\s*$", line)
    if m:
        image=m.group(1).strip()
    m=re.match(r"^    command:\\s*\\[(.*)\\]\\s*$", line)
    if m:
        parts=re.findall(r"['\\"]([^'\\"]+)['\\"]", m.group(1))
        cmd=" ".join(parts) if parts else m.group(1)
        continue
    m=re.match(r"^    command:\\s+(.+)$", line)
    if m and not m.group(1).startswith("|") and not m.group(1).startswith(">") and m.group(1)!="":
        cmd=m.group(1).strip().strip("'\\"")
flush()
out.close()
PY
  fi

  : > "$WORK/services"
  local name cmd image kind_label extra_paths has_build kind dist task watches p
  while IFS=$'\\t' read -r name cmd image kind_label extra_paths has_build; do
    [[ -z "\${name:-}" ]] && continue
    kind="$(classify_kind "$name" "$cmd" "$image" "$kind_label")"
    [[ "$kind" == "skip" ]] && continue
    dist="$(dist_from_command "$name" "$cmd")"
    task=""
    watches=""
    case "$kind" in
      web|console)
        [[ -d "$ROOT/src/$name" ]] && watches="$watches src/$name"
        [[ -d "$ROOT/src/common" ]] && watches="$watches src/common"
        task="$(build_task_for "$name")"
        ;;
      static)
        [[ -d "$ROOT/src/$name" ]] && watches="$watches src/$name"
        [[ -d "$ROOT/src/common" ]] && watches="$watches src/common"
        task="$(build_task_for "$name")"
        ;;
      nginx)
        dist=""
        if [[ -z "$extra_paths" && -d "$ROOT/runtime/nginx/conf" ]]; then
          watches="$watches runtime/nginx/conf"
        fi
        ;;
      mongo)
        dist=""
        [[ -f "$ROOT/runtime/mongo/conf/mongod.conf" ]] && watches="$watches runtime/mongo/conf/mongod.conf"
        [[ -d "$ROOT/runtime/mongo/init" ]] && watches="$watches runtime/mongo/init"
        ;;
      coturn)
        dist=""
        turn_conf="$(coturn_conf_path)"
        [[ -f "$ROOT/$turn_conf" ]] && watches="$watches $turn_conf"
        ;;
      mediamtx)
        dist=""
        [[ -f "$ROOT/runtime/mediamtx/mediamtx.yml" ]] && watches="$watches runtime/mediamtx/mediamtx.yml"
        ;;
    esac
    if [[ -n "$extra_paths" ]]; then
      extra_paths="\${extra_paths//,/ }"
      for p in $extra_paths; do
        [[ -n "$p" ]] && watches="$watches $p"
      done
    fi
    watches="$(printf '%s' "$watches" | awk '{$1=$1; print}')"
    printf '%s|%s|%s|%s|%s|%s|%s\\n' "$name" "$kind" "$dist" "$task" "$has_build" "$watches" "$image" >> "$WORK/services"
  done < "$raw"

  if [[ ! -s "$WORK/services" ]]; then
${$tr("init.deploy.m048")}
  fi
${$tr("init.deploy.m049")}
}

shared_dep_paths() {
  local paths=""
  [[ -f "$ROOT/deno.json" ]] && paths="$paths deno.json"
  [[ -f "$ROOT/import_map.json" ]] && paths="$paths import_map.json"
  if [[ -f "$ROOT/deno.lock" ]] && git -C "$ROOT" ls-files --error-unmatch deno.lock >/dev/null 2>&1; then
    paths="$paths deno.lock"
  fi
  [[ -f "$ROOT/package.json" ]] && paths="$paths package.json"
  [[ -f "$ROOT/bun.lock" ]] && paths="$paths bun.lock"
  [[ -f "$ROOT/bun.lockb" ]] && paths="$paths bun.lockb"
  printf '%s' "$paths" | awk '{$1=$1; print}'
}

input_fingerprint() {
  local kind="$1" watches="$2" image="$3"
  local tmp p tmp_img=""
  tmp="$(mktemp "\${TMPDIR:-/tmp}/deploy-infp.XXXXXX")"
  for p in $watches; do
    if [[ "$p" == "src/common" && -n "\${WORK:-}" && -f "$WORK/fp-common.lines" ]]; then
      cat "$WORK/fp-common.lines" >> "$tmp"
    else
      hash_path_lines "$ROOT/$p" >> "$tmp"
    fi
  done
  case "$kind" in
    web|static|console)
      if [[ -n "\${WORK:-}" && -f "$WORK/fp-deps.lines" ]]; then
        cat "$WORK/fp-deps.lines" >> "$tmp"
      else
        for p in $(shared_dep_paths); do
          hash_path_lines "$ROOT/$p" >> "$tmp"
        done
      fi
      ;;
    nginx|mongo|coturn|mediamtx)
      tmp_img="$(mktemp "\${TMPDIR:-/tmp}/deploy-img.XXXXXX")"
      printf '%s\\n' "$image" > "$tmp_img"
      hash_path_lines "$tmp_img" >> "$tmp"
      ;;
  esac
  hash_from_lines_file "$tmp"
  rm -f "$tmp"
  if [[ -n "$tmp_img" ]]; then rm -f "$tmp_img"; fi
}

prepare_shared_fp_cache() {
  local p
  [[ -n "\${WORK:-}" ]] || return 0
  : > "$WORK/fp-common.lines"
  : > "$WORK/fp-deps.lines"
  if [[ -d "$ROOT/src/common" ]]; then
    hash_path_lines "$ROOT/src/common" > "$WORK/fp-common.lines"
  fi
  for p in $(shared_dep_paths); do
    hash_path_lines "$ROOT/$p" >> "$WORK/fp-deps.lines"
  done
}

output_fingerprint() {
  local kind="$1" dist="$2"
  case "$kind" in
    web|static)
      if [[ -n "$dist" && -d "$ROOT/$dist" ]]; then
        hash_paths "$ROOT/$dist"
      else
        printf '%s\\n' "missing"
      fi
      ;;
    *)
      printf '%s\\n' "n/a"
      ;;
  esac
}

compose_fingerprint() {
  local name="$1" has_build="$2"
  local hex="missing"
  if [[ -s "$WORK/compose.json" ]]; then
    hex="$(python3 - "$WORK/compose.json" "$name" <<'PY'
import hashlib,json,sys
doc=json.load(open(sys.argv[1]))
svc=(doc.get("services") or {}).get(sys.argv[2])
if svc is None:
    print("missing")
else:
    blob=json.dumps(svc, sort_keys=True, default=str, ensure_ascii=True)
    print(hashlib.sha256(blob.encode("utf-8")).hexdigest())
PY
)"
  else
    hex="$(python3 - "$COMPOSE_FILE" "$name" <<'PY'
import hashlib,re,sys
text=open(sys.argv[1]).read().splitlines()
name=sys.argv[2]
section=None
cur=None
buf=[]
for line in text:
    if re.match(r"^[A-Za-z0-9_.-]+:\\s*$", line):
        section=line.split(":",1)[0]
        cur=None
        continue
    if section!="services":
        continue
    m=re.match(r"^  ([A-Za-z0-9_.-]+):\\s*$", line)
    if m:
        if m.group(1)==name:
            cur=m.group(1)
            buf=[line]
        else:
            if cur:
                break
            cur=None
        continue
    if cur:
        buf.append(line)
if not buf:
    print("missing")
else:
    blob="\\n".join(buf)+"\\n"
    print(hashlib.sha256(blob.encode("utf-8")).hexdigest())
PY
)"
  fi
  if [[ "$has_build" == "1" && -f "$ROOT/Dockerfile" ]]; then
    printf '%s\\n' "\${hex}:$(sha256_file "$ROOT/Dockerfile")" | sha256_stdin
  else
    printf '%s\\n' "$hex"
  fi
}

refresh_ps() {
  if ! compose ps -a --format '{{.Service}}	{{.State}}	{{.Health}}' > "$WORK/ps.tsv" 2>"$WORK/ps.err"; then
    : > "$WORK/ps.tsv"
${$tr("init.deploy.m050")}
  fi
}

service_status() {
  local name="$1" line state health
  line="$(awk -F '\\t' -v n="$name" '$1==n {print; exit}' "$WORK/ps.tsv" 2>/dev/null || true)"
  if [[ -z "$line" ]]; then
    printf '%s\\n' "missing"
    return 0
  fi
  state="$(printf '%s' "$line" | awk -F '\\t' '{print tolower($2)}')"
  health="$(printf '%s' "$line" | awk -F '\\t' '{print tolower($3)}')"
  case "$state" in
    running|up)
      case "$health" in
        unhealthy) printf '%s\\n' "unhealthy" ;;
        starting) printf '%s\\n' "starting" ;;
        *) printf '%s\\n' "running" ;;
      esac
      ;;
    exited|dead|created|paused|restarting) printf '%s\\n' "$state" ;;
    *) printf '%s\\n' "\${state:-unknown}" ;;
  esac
}

needs_deploy() {
  case "$1" in
    missing|exited|dead|created|paused) return 0 ;;
    *) return 1 ;;
  esac
}

wait_until_running() {
  local name="$1" timeout="\${2:-$MONGO_WAIT_SECONDS}" elapsed=0 status
  [[ "$DRY_RUN" -eq 1 ]] && return 0
  while [[ "$elapsed" -lt "$timeout" ]]; do
    refresh_ps
    status="$(service_status "$name")"
    if [[ "$status" == "running" ]]; then
      return 0
    fi
    if [[ "$status" == "exited" || "$status" == "dead" || "$status" == "unhealthy" ]]; then
${$tr("init.deploy.m051")}
      return 1
    fi
    sleep 2
    elapsed=$((elapsed + 2))
  done
${$tr("init.deploy.m052")}
  return 1
}

state_field() {
  local name="$1" col="$2"
  [[ -f "$STATE_FILE" ]] || return 0
  awk -F '\\t' -v n="$name" -v c="$col" '
    function is_hex(v) { return v ~ /^[0-9a-f]+$/ && length(v) == 64 }
    function is_out(v) { return is_hex(v) || v == "n/a" || v == "missing" }
    function is_in(v) { return is_hex(v) || v == "missing" }
    $1 == n && NF == 6 && is_out($3) && is_in($4) && is_in($5) { print $c; exit }
  ' "$STATE_FILE"
}

state_keep_filter() {
  awk -F '\\t' -v n="\${1:-}" '
    function is_hex(v) { return v ~ /^[0-9a-f]+$/ && length(v) == 64 }
    function is_out(v) { return is_hex(v) || v == "n/a" || v == "missing" }
    function is_in(v) { return is_hex(v) || v == "missing" }
    /^#/ || NF == 0 { next }
    n != "" && $1 == n { next }
    $1 !~ /^[A-Za-z0-9][A-Za-z0-9_.-]*$/ { next }
    NF == 6 && is_out($3) && is_in($4) && is_in($5) { print }
  '
}

state_row_corrupt() {
  local name="$1"
  [[ -f "$STATE_FILE" ]] || return 1
  awk -F '\\t' -v n="$name" '
    function is_hex(v) { return v ~ /^[0-9a-f]+$/ && length(v) == 64 }
    function is_out(v) { return is_hex(v) || v == "n/a" || v == "missing" }
    function is_in(v) { return is_hex(v) || v == "missing" }
    $1 == n {
      seen = 1
      if (NF == 6 && is_out($3) && is_in($4) && is_in($5)) good = 1
    }
    END { exit (seen && !good) ? 0 : 1 }
  ' "$STATE_FILE"
}

clean_output_fp() {
  local kind="$1" dist="$2" fp="$3"
  case "$fp" in
    n/a|missing) printf '%s\\n' "$fp"; return 0 ;;
  esac
  if [[ "$fp" =~ ^[0-9a-f]{64}$ ]]; then
    printf '%s\\n' "$fp"
    return 0
  fi
  ${$tr("init.deploy.m258")}
  output_fingerprint "$kind" "$dist"
}

state_put() {
  local name="$1" commit="$2" out_fp="$3" in_fp="$4" cmp_fp="$5"
  local ts tmp
  [[ "$DRY_RUN" -eq 1 ]] && return 0
  mkdir -p "$DEPLOY_DIR"
  ts="$(date '+%Y-%m-%d %H:%M:%S %z')"
  tmp="$(mktemp "\${TMPDIR:-/tmp}/deploy-state.XXXXXX")"
  if [[ -f "$STATE_FILE" ]]; then
    state_keep_filter "$name" < "$STATE_FILE" > "$tmp" || true
  else
    : > "$tmp"
  fi
  printf '%s\\t%s\\t%s\\t%s\\t%s\\t%s\\n' "$name" "$commit" "$out_fp" "$in_fp" "$cmp_fp" "$ts" >> "$tmp"
  {
    printf '%s\\n' "# name	commit	output_fp	input_fp	compose_fp	updatedAt"
    LC_ALL=C sort -t "$(printf '\\t')" -k1,1 "$tmp"
  } > "$STATE_FILE"
  rm -f "$tmp"
}

current_commit() {
  git -C "$ROOT" rev-parse HEAD 2>/dev/null || printf '%s\\n' "unknown"
}

safe_build() {
  local name="$1" dist="$2" task="$3"
  local bak=""
  if [[ -z "$task" ]]; then
${$tr("init.deploy.m053")}
  fi
  if [[ "$DRY_RUN" -eq 1 ]]; then
${$tr("init.deploy.m054")}
    return 0
  fi
  if [[ -n "$dist" && -d "$ROOT/$dist" ]]; then
    bak="$ROOT/\${dist}.bak.$$"
    mv "$ROOT/$dist" "$bak"
  fi
${$tr("init.deploy.m257")}
  if run_build_task "$task" >&2; then
    [[ -n "$bak" && -d "$bak" ]] && rm -rf "$bak"
    return 0
  fi
  if [[ -n "$bak" && -d "$bak" ]]; then
    rm -rf "$ROOT/$dist"
    mv "$bak" "$ROOT/$dist"
${$tr("init.deploy.m055")}
  else
${$tr("init.deploy.m056")}
  fi
  return 1
}

sync_shared_test_nginx() {
  local project src dest_dir dest tmp bak
  [[ "$ENV_TYPE" == "test" ]] || return 0
  dest_dir="\${SHARED_NGINX_CONF_DIR:-}"
  [[ -n "$dest_dir" ]] || return 0
  dest_dir="\${dest_dir%/}"
  project="$(get_compose_project_name)"
  [[ -n "$project" ]] || return 0
  src="$ROOT/runtime/deploy/nginx-test/\${project}.conf"
  dest="$dest_dir/\${project}.conf"
${$tr("init.deploy.m057")}
${$tr("init.deploy.m060")}
  if [[ "$DRY_RUN" -eq 1 ]]; then
    if [[ -f "$dest" ]] && cmp -s "$src" "$dest"; then
${$tr("init.deploy.m058")}
    else
${$tr("init.deploy.m059")}
    fi
    return 0
  fi
  if [[ -f "$dest" ]] && cmp -s "$src" "$dest"; then
${$tr("init.deploy.m061")}
    return 0
  fi
  tmp="$(mktemp "\${TMPDIR:-/tmp}/deploy-nginx.XXXXXX")"
  bak="$(mktemp "\${TMPDIR:-/tmp}/deploy-nginx.bak.XXXXXX")"
  [[ -f "$dest" ]] && cp "$dest" "$bak" || bak=""
  cp "$src" "$tmp"
  cp "$tmp" "$dest"
  rm -f "$tmp"
  if ! docker exec nginx nginx -t; then
    if [[ -n "$bak" && -f "$bak" ]]; then
      cp "$bak" "$dest"
      rm -f "$bak"
${$tr("init.deploy.m062")}
    fi
${$tr("init.deploy.m063")}
  fi
  [[ -n "$bak" ]] && rm -f "$bak"
  docker exec nginx nginx -s reload
${$tr("init.deploy.m064")}
}

service_can_roll() {
  local name="$1"
  [[ -s "$WORK/compose.json" ]] || return 1
  python3 - "$WORK/compose.json" "$name" <<'PY'
import json, sys
doc = json.load(open(sys.argv[1]))
svc = (doc.get("services") or {}).get(sys.argv[2]) or {}
sys.exit(0 if not svc.get("container_name") else 1)
PY
}

service_has_image() {
  local name="$1" img=""
  if [[ -n "\${WORK:-}" && -s "$WORK/compose.json" ]]; then
    img="$(python3 - "$WORK/compose.json" "$name" <<'PY'
import json, sys
doc = json.load(open(sys.argv[1]))
svc = (doc.get("services") or {}).get(sys.argv[2]) or {}
print(svc.get("image") or "")
PY
)"
  fi
  if [[ -z "$img" ]]; then
    img="$(get_compose_project_name)-$name"
  fi
  docker image inspect "$img" >/dev/null 2>&1
}

roll_reload_service() {
  local name="$1" has_build="$2" build_image="\${3:-}"
  local old_ids="" fixed="$(get_compose_project_name)-\${name}" fixed_id="" id h has_hc oid
  local old_count=0 target=0 elapsed=0 timeout=90 found_new=0 new_ids="" is_old=0

  if [[ -z "$build_image" ]]; then
    build_image="$has_build"
  fi

  if [[ "$DRY_RUN" -eq 1 ]]; then
    ${$tr("init.deploy.m065")}
    return 0
  fi

  if [[ "$build_image" == "1" ]]; then
    ${$tr("init.deploy.m066")}
    compose build "$name"
  elif [[ "$has_build" == "1" ]] && ! service_has_image "$name"; then
    ${$tr("init.deploy.m265")}
    compose build "$name"
  fi

  old_ids="$(compose ps -q "$name" 2>/dev/null | tr '\\n' ' ' || true)"
  if docker inspect "$fixed" >/dev/null 2>&1; then
    fixed_id="$(docker inspect -f '{{.Id}}' "$fixed")"
    case " $old_ids " in
      *" $fixed_id "*|*" \${fixed_id:0:12} "*) ;;
      *) old_ids="$old_ids $fixed_id" ;;
    esac
  fi
  old_ids="$(printf '%s' "$old_ids" | awk '{$1=$1; print}')"

  if [[ -z "$old_ids" ]]; then
    ${$tr("init.deploy.m067")}
    compose up -d --no-deps "$name"
    wait_until_running "$name" 60
    return $?
  fi

  old_count="$(printf '%s\\n' $old_ids | grep -c . || true)"
  target=$((old_count + 1))
  ${$tr("init.deploy.m068")}
  compose up -d --no-deps --scale "\${name}=\${target}" --no-recreate "$name"

  while [[ "$elapsed" -lt "$timeout" ]]; do
    new_ids="$(compose ps -q "$name" 2>/dev/null || true)"
    for id in $new_ids; do
      is_old=0
      for oid in $old_ids; do
        if [[ "$id" == "$oid" || "$id" == "\${oid:0:12}" || "$oid" == "\${id:0:12}" ]]; then
          is_old=1
          break
        fi
      done
      [[ "$is_old" -eq 1 ]] && continue
      h="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id" 2>/dev/null || true)"
      has_hc="$(docker inspect -f '{{if .State.Health}}yes{{else}}no{{end}}' "$id" 2>/dev/null || echo no)"
      if [[ "$h" == "healthy" || ( "$has_hc" == "no" && "$h" == "running" ) ]]; then
        found_new=1
        break 2
      fi
    done
    sleep 2
    elapsed=$((elapsed + 2))
  done

  if [[ "$found_new" -ne 1 ]]; then
    ${$tr("init.deploy.m069")}
    return 1
  fi

  ${$tr("init.deploy.m070")}
  for id in $old_ids; do
    docker stop -t 15 "$id" >/dev/null 2>&1 || true
    docker rm -f "$id" >/dev/null 2>&1 || true
  done

  compose up -d --no-deps --scale "\${name}=1" --no-recreate "$name" >/dev/null || true
  refresh_ps
  wait_until_running "$name" 30
}

reload_service() {
  local name="$1" has_build="$2" mode="$3"
  local args=(up -d --no-deps)
  local build_image=0

  case "$mode" in
    recreate) build_image="$has_build" ;;
    start)
      if [[ "$has_build" == "1" ]]; then
        if service_has_image "$name"; then
          build_image=0
        else
          build_image=1
        fi
      fi
      ;;
    restart) build_image=0 ;;
  esac
  if [[ "$has_build" == "1" && "$build_image" != "1" ]] && ! service_has_image "$name"; then
    build_image=1
  fi

  if [[ "$mode" == "recreate" || "$mode" == "restart" ]] && service_can_roll "$name"; then
    roll_reload_service "$name" "$has_build" "$build_image"
    return $?
  fi

  case "$mode" in
    recreate)
      args+=(--force-recreate)
      [[ "$build_image" == "1" ]] && args+=(--build)
      ;;
    start)
      [[ "$build_image" == "1" ]] && args+=(--build)
      ;;
    restart)
      if [[ "$DRY_RUN" -eq 1 ]]; then
        log "DRY-RUN docker compose -f $COMPOSE_FILE restart $name"
        return 0
      fi
      ${$tr("init.deploy.m071")}
      compose restart "$name"
      return 0
      ;;
  esac
  if [[ "$DRY_RUN" -eq 1 ]]; then
    log "DRY-RUN docker compose -f $COMPOSE_FILE \${args[*]} $name"
    return 0
  fi
  ${$tr("init.deploy.m072")}
  compose "\${args[@]}" "$name"
}

build_app_if_needed() {
  local name="$1" kind="$2" dist="$3" task="$4"
  local old_out="missing" out_fp
  case "$kind" in
    web|static|console) ;;
    *)
      printf '%s\\n' "n/a"
      return 0
      ;;
  esac
  if [[ -n "$dist" && -d "$ROOT/$dist" ]]; then
    old_out="$(hash_paths "$ROOT/$dist")"
  fi
  if ! safe_build "$name" "$dist" "$task"; then
    return 1
  fi
  out_fp="$(output_fingerprint "$kind" "$dist")"
  if [[ "$DRY_RUN" -eq 1 ]]; then
    printf '%s %s\\n' "$out_fp" "unknown"
    return 0
  fi
  if [[ "$old_out" != "missing" && "$out_fp" == "$old_out" ]]; then
    printf '%s %s\\n' "$out_fp" "unchanged"
  else
    printf '%s %s\\n' "$out_fp" "changed"
  fi
}

process_service() {
  local name="$1" kind="$2" dist="$3" task="$4" has_build="$5" watches="$6" image="$7"
  local status in_fp out_fp cmp_fp saved_in saved_out saved_cmp
  local force=0 path="upgrade" need_reload=0 reload_mode="restart"
  local build_result="" out_changed="unknown"

  status="$(service_status "$name")"
  in_fp="$(input_fingerprint "$kind" "$watches" "$image")"
  cmp_fp="$(compose_fingerprint "$name" "$has_build")"
  out_fp="$(output_fingerprint "$kind" "$dist")"
  saved_in="$(state_field "$name" 4 || true)"
  saved_out="$(state_field "$name" 3 || true)"
  saved_cmp="$(state_field "$name" 5 || true)"
  local corrupt=0
  if state_row_corrupt "$name"; then
    corrupt=1
    saved_in=""
    saved_out=""
    saved_cmp=""
  fi
  should_force "$name" && force=1

  turn_conf="$(coturn_conf_path)"
  if [[ "$kind" == "coturn" && ! -f "$ROOT/$turn_conf" ]]; then
    ${$tr("init.deploy.m264")}
    return 0
  fi
  if [[ "$kind" == "mediamtx" && ! -f "$ROOT/runtime/mediamtx/mediamtx.yml" ]]; then
    if grep -Eq '(^|[[:space:]])(\\.\\/)?runtime/mediamtx/mediamtx\\.yml(:|[[:space:]]|$)' "$COMPOSE_FILE"; then
      ${$tr("init.deploy.m074")}
      return 0
    fi
  fi

  if [[ "$kind" == "mongo" ]]; then
    require_real_mongo_password
  fi

  if needs_deploy "$status"; then
    path="deploy"
  else
    path="upgrade"
  fi

  ${$tr("init.deploy.m075")}

  if [[ "$path" == "deploy" ]]; then
    ${$tr("init.deploy.m076")}
    case "$kind" in
      web|static|console)
        build_result="$(build_app_if_needed "$name" "$kind" "$dist" "$task")" || return 1
        out_fp="$(clean_output_fp "$kind" "$dist" "\${build_result%% *}")"
        ;;
    esac
    if [[ "$force" -eq 1 || ( -n "$saved_cmp" && "$cmp_fp" != "$saved_cmp" ) ]]; then
      reload_mode="recreate"
    else
      reload_mode="start"
    fi
    if ! reload_service "$name" "$has_build" "$reload_mode"; then
      ${$tr("init.deploy.m077")}
      return 1
    fi
    if [[ "$kind" == "mongo" ]]; then
      ${$tr("init.deploy.m078")}
    fi
    refresh_ps
    state_put "$name" "$(current_commit)" "$out_fp" "$in_fp" "$cmp_fp"
    ${$tr("init.deploy.m079")}
    return 0
  fi

  ${$tr("init.deploy.m080")}

  if [[ "$status" == "starting" ]]; then
    ${$tr("init.deploy.m081")}
    if wait_until_running "$name" 30; then
      status="running"
    else
      need_reload=1
      reload_mode="start"
      ${$tr("init.deploy.m082")}
    fi
  fi

  if [[ "$status" == "unhealthy" || "$status" == "restarting" ]]; then
    need_reload=1
    reload_mode="start"
    ${$tr("init.deploy.m083")}
  fi

  if [[ "$force" -eq 1 ]]; then
    need_reload=1
    reload_mode="recreate"
    ${$tr("init.deploy.m084")}
    case "$kind" in
      web|static|console)
        build_result="$(build_app_if_needed "$name" "$kind" "$dist" "$task")" || return 1
        out_fp="$(clean_output_fp "$kind" "$dist" "\${build_result%% *}")"
        ;;
    esac
  fi

  if [[ -n "$saved_cmp" && "$cmp_fp" != "$saved_cmp" ]]; then
    need_reload=1
    reload_mode="recreate"
    ${$tr("init.deploy.m085")}
  fi

  if [[ "$force" -eq 0 ]]; then
    if [[ -z "$saved_in" || "$in_fp" != "$saved_in" ]]; then
      case "$kind" in
        web|static|console)
          if [[ -z "$saved_in" ]]; then
            if [[ "$corrupt" -eq 1 ]]; then
              ${$tr("init.deploy.m086")}
            else
              ${$tr("init.deploy.m087")}
            fi
            build_result="$(build_app_if_needed "$name" "$kind" "$dist" "$task")" || return 1
            out_fp="$(clean_output_fp "$kind" "$dist" "\${build_result%% *}")"
            need_reload=1
            [[ "$reload_mode" == "recreate" ]] || reload_mode="restart"
          else
            ${$tr("init.deploy.m088")}
            build_result="$(build_app_if_needed "$name" "$kind" "$dist" "$task")" || return 1
            out_fp="$(clean_output_fp "$kind" "$dist" "\${build_result%% *}")"
            out_changed="\${build_result##* }"
            need_reload=1
            [[ "$reload_mode" == "recreate" ]] || reload_mode="restart"
            if [[ "$out_changed" == "changed" ]]; then
              ${$tr("init.deploy.m089")}
            else
              ${$tr("init.deploy.m090")}
            fi
          fi
          ;;
        nginx|mongo|coturn|mediamtx)
          if [[ -n "$saved_in" && "$in_fp" != "$saved_in" ]]; then
            need_reload=1
            reload_mode="recreate"
            ${$tr("init.deploy.m091")}
          elif [[ -z "$saved_in" ]]; then
            need_reload=1
            reload_mode="recreate"
            if [[ "$corrupt" -eq 1 ]]; then
              ${$tr("init.deploy.m263")}
            else
              ${$tr("init.deploy.m092")}
            fi
          fi
          ;;
      esac
    elif [[ -n "$saved_out" && "$out_fp" != "$saved_out" && "$out_fp" != "n/a" ]]; then
      need_reload=1
      [[ "$reload_mode" == "recreate" ]] || reload_mode="restart"
      ${$tr("init.deploy.m093")}
    fi
  fi

  if [[ "$need_reload" -eq 1 ]]; then
    if ! reload_service "$name" "$has_build" "$reload_mode"; then
      ${$tr("init.deploy.m094")}
      return 1
    fi
    if [[ "$kind" == "mongo" ]]; then
      ${$tr("init.deploy.m095")}
    fi
    refresh_ps
    ${$tr("init.deploy.m096")}
  else
    ${$tr("init.deploy.m098")}
  fi

  state_put "$name" "$(current_commit)" "$out_fp" "$in_fp" "$cmp_fp"
  return 0
}

process_in_order() {
  local failed=0
  local name kind dist task has_build watches image

  refresh_ps

  local order_file="$WORK/order"
  : > "$order_file"
  awk -F '|' '$2=="mongo"' "$WORK/services" >> "$order_file"
  awk -F '|' '$2=="coturn"' "$WORK/services" >> "$order_file"
  awk -F '|' '$2=="mediamtx"' "$WORK/services" >> "$order_file"
  awk -F '|' '$2=="web" || $2=="static" || $2=="console"' "$WORK/services" >> "$order_file"
  awk -F '|' '$2=="nginx"' "$WORK/services" >> "$order_file"

  while IFS='|' read -r name kind dist task has_build watches image; do
    [[ -z "\${name:-}" ]] && continue
    if [[ -n "$ONLY_LIST" ]]; then
      case " $ONLY_LIST " in
        *" $name "*) ;;
        *) continue ;;
      esac
    fi
    if ! process_service "$name" "$kind" "$dist" "$task" "$has_build" "$watches" "$image"; then
      failed=1
    fi
  done < "$order_file"

  return "$failed"
}

install_hook() {
  local hook_dir hook
  hook_dir="$(git -C "$ROOT" rev-parse --git-dir)/hooks"
  hook="$hook_dir/post-merge"
  mkdir -p "$hook_dir"
  cat > "$hook" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
ROOT="$(git rev-parse --show-toplevel)"
exec "$ROOT/deploy.sh" --hook
EOF
  chmod +x "$hook"
${$tr("init.deploy.m099")}
}

acquire_lock() {
  mkdir -p "$DEPLOY_DIR"
  local waited=0 max_wait=180 old_pid=""
  while true; do
    if [[ -f "$LOCK_FILE" ]]; then
      old_pid="$(tr -d ' \\t\\n' < "$LOCK_FILE" || true)"
      if [[ -n "$old_pid" ]] && kill -0 "$old_pid" 2>/dev/null; then
        if [[ "$waited" -ge "$max_wait" ]]; then
${$tr("init.deploy.m100")}
        fi
        if [[ $((waited % 30)) -eq 0 ]]; then
${$tr("init.deploy.m101")}
        fi
        sleep 5
        waited=$((waited + 5))
        continue
      fi
${$tr("init.deploy.m102")}
      rm -f "$LOCK_FILE"
    fi
    if (set -C; printf '%s\\n' "$$" > "$LOCK_FILE"); then
      HOLDING_LOCK=1
      return 0
    fi
    sleep 1
    waited=$((waited + 1))
    if [[ "$waited" -ge "$max_wait" ]]; then
${$tr("init.deploy.m103")}
    fi
  done
}

release_lock() {
  if [[ "$HOLDING_LOCK" -eq 1 && -f "$LOCK_FILE" ]]; then
    rm -f "$LOCK_FILE"
    HOLDING_LOCK=0
  fi
  if [[ -n "$WORK" && -d "$WORK" ]]; then
    rm -rf "$WORK"
  fi
}

cleanup() {
  release_lock
}

deploy_once() {
  discover_services
  prepare_shared_fp_cache
  process_in_order
}

deps_fingerprint() {
  local paths="" p
  for p in $(shared_dep_paths); do
    paths="$paths $ROOT/$p"
  done
  hash_paths $paths
}

ensure_deno_deps() {
  local fp saved deps_fp_file="$DEPLOY_DIR/deps.fp"
  if [[ ! -f "$ROOT/deno.json" && -f "$ROOT/package.json" ]]; then
    if [[ "$DRY_RUN" -eq 1 ]]; then
${$tr("init.deploy.m104")}
      return 0
    fi
${$tr("init.deploy.m105")}
    fp="$(deps_fingerprint)"
    if [[ -f "$deps_fp_file" ]]; then
      saved="$(tr -d [:space:] < "$deps_fp_file" || true)"
      if [[ -n "$saved" && "$saved" == "$fp" && "$fp" != "empty" ]]; then
${$tr("init.deploy.m256")}
        return 0
      fi
    fi
${$tr("init.deploy.m106")}
${$tr("init.deploy.m107")}
    mkdir -p "$DEPLOY_DIR"
    printf '%s
' "$fp" > "$deps_fp_file"
    return 0
  fi
  if [[ "$DRY_RUN" -eq 1 ]]; then
${$tr("init.deploy.m108")}
    return 0
  fi
${$tr("init.deploy.m109")}
  fp="$(deps_fingerprint)"
  if [[ -f "$deps_fp_file" ]]; then
    saved="$(tr -d [:space:] < "$deps_fp_file" || true)"
    if [[ -n "$saved" && "$saved" == "$fp" && "$fp" != "empty" ]]; then
${$tr("init.deploy.m255")}
      return 0
    fi
  fi
${$tr("init.deploy.m110")}
${$tr("init.deploy.m111")}
  mkdir -p "$DEPLOY_DIR"
  printf '%s
' "$fp" > "$deps_fp_file"
}


RED="[0;31m"
GREEN="[0;32m"
YELLOW="[1;33m"
BLUE="[0;34m"
NC="[0m"
FORCE_BUILD=false
COMPOSE_PROFILES=()
REMAINING_ARGS=()

detect_compose_cmd() {
  if docker compose version &>/dev/null; then
    echo "docker compose"
    return 0
  fi
  if command -v docker-compose &>/dev/null && docker-compose --version &>/dev/null; then
    echo "docker-compose"
    return 0
  fi
  return 1
}

check_docker() {
  if ! command -v docker &>/dev/null; then
${$tr("init.deploy.m112")}
    return 1
  fi
  if ! docker info &>/dev/null; then
${$tr("init.deploy.m113")}
    return 1
  fi
  return 0
}

install_docker() {
  local os
  os="$(uname -s)"
  if [[ "$os" == "Linux" ]]; then
${$tr("init.deploy.m114")}
    if command -v curl &>/dev/null; then
      if curl -fsSL https://get.docker.com | sh; then
${$tr("init.deploy.m115")}
        sudo systemctl enable --now docker 2>/dev/null || true
        return 0
      fi
    fi
    if command -v apt-get &>/dev/null; then
      sudo apt-get update -qq && sudo apt-get install -y docker.io
      sudo systemctl enable --now docker
      return 0
    fi
    if command -v dnf &>/dev/null; then
      sudo dnf install -y dnf-plugins-core && sudo dnf config-manager -y --add-repo https://download.docker.com/linux/fedora/docker-ce.repo
      sudo dnf install -y docker-ce docker-ce-cli containerd.io
      sudo systemctl enable --now docker
      return 0
    fi
    if command -v yum &>/dev/null; then
      sudo yum install -y yum-utils && sudo yum-config-manager -y --add-repo https://download.docker.com/linux/centos/docker-ce.repo
      sudo yum install -y docker-ce docker-ce-cli containerd.io
      sudo systemctl enable --now docker
      return 0
    fi
${$tr("init.deploy.m116")}
    return 1
  fi
  if [[ "$os" == "Darwin" ]]; then
${$tr("init.deploy.m117")}
    if command -v brew &>/dev/null; then
      if brew install --cask docker; then
${$tr("init.deploy.m118")}
        start_docker
        return 0
      fi
    fi
${$tr("init.deploy.m119")}
    return 1
  fi
${$tr("init.deploy.m120")}
  return 1
}

start_docker() {
  local os
  os="$(uname -s)"
  if [[ "$os" == "Linux" ]]; then
    if command -v systemctl &>/dev/null; then
      sudo systemctl start docker 2>/dev/null && return 0
    fi
    if command -v service &>/dev/null; then
      sudo service docker start 2>/dev/null && return 0
    fi
${$tr("init.deploy.m121")}
    return 1
  fi
  if [[ "$os" == "Darwin" ]]; then
${$tr("init.deploy.m122")}
${$tr("init.deploy.m123")}
    return 1
  fi
  return 1
}

install_compose() {
  local os
  os="$(uname -s)"
  if [[ "$os" == "Linux" ]]; then
${$tr("init.deploy.m124")}
    if command -v apt-get &>/dev/null; then
      sudo apt-get update -qq && sudo apt-get install -y docker-compose-plugin 2>/dev/null && return 0
    fi
    if command -v dnf &>/dev/null; then
      sudo dnf install -y docker-compose-plugin 2>/dev/null && return 0
    fi
    if command -v yum &>/dev/null; then
      sudo yum install -y docker-compose-plugin 2>/dev/null && return 0
    fi
    local ver="v2.24.0" bin_path="/usr/local/bin/docker-compose" arch
    arch="$(uname -m)"
    [[ "$arch" == "arm64" ]] && arch="aarch64"
    [[ "$arch" != "x86_64" ]] && [[ "$arch" != "aarch64" ]] && arch="x86_64"
    if command -v curl &>/dev/null; then
      if sudo curl -fsSL "https://github.com/docker/compose/releases/download/\${ver}/docker-compose-linux-\${arch}" -o "$bin_path"; then
        sudo chmod +x "$bin_path"
        return 0
      fi
    fi
${$tr("init.deploy.m125")}
    return 1
  fi
  if [[ "$os" == "Darwin" ]]; then
${$tr("init.deploy.m126")}
    if command -v brew &>/dev/null; then
      brew install docker-compose 2>/dev/null && return 0
    fi
${$tr("init.deploy.m127")}
    return 1
  fi
  return 1
}

ensure_docker_ready() {
  if check_docker; then
    return 0
  fi
  if ! command -v docker &>/dev/null; then
    if [[ "\${DOCKER_SH_AUTO_INSTALL:-0}" != "1" ]] && [[ -t 0 ]]; then
${$tr("init.deploy.m128")}
      read -r -n 1 reply
      echo ""
      [[ "\${reply,,}" != "y" ]] && [[ "$reply" != "Y" ]] && exit 1
    elif [[ "\${DOCKER_SH_AUTO_INSTALL:-0}" != "1" ]]; then
${$tr("init.deploy.m129")}
      exit 1
    fi
    if ! install_docker; then
      exit 1
    fi
    if ! command -v docker &>/dev/null; then
${$tr("init.deploy.m130")}
      exit 1
    fi
  fi
  if ! docker info &>/dev/null; then
    if [[ "\${DOCKER_SH_AUTO_INSTALL:-0}" != "1" ]] && [[ -t 0 ]]; then
${$tr("init.deploy.m131")}
      read -r -n 1 reply
      echo ""
      [[ "\${reply,,}" != "y" ]] && [[ "$reply" != "Y" ]] && exit 1
    elif [[ "\${DOCKER_SH_AUTO_INSTALL:-0}" != "1" ]]; then
${$tr("init.deploy.m132")}
      exit 1
    fi
    if ! start_docker; then
      exit 1
    fi
${$tr("init.deploy.m133")}
    for i in {1..30}; do
      sleep 1
      docker info &>/dev/null && return 0
    done
${$tr("init.deploy.m134")}
    exit 1
  fi
  return 0
}

ensure_compose_ready() {
  local cmd
  cmd=$(detect_compose_cmd) && echo "$cmd" && return 0
${$tr("init.deploy.m135")}
  if [[ "\${DOCKER_SH_AUTO_INSTALL:-0}" != "1" ]] && [[ -t 0 ]]; then
${$tr("init.deploy.m136")}
    read -r -n 1 reply
    echo ""
    [[ "\${reply,,}" != "y" ]] && [[ "$reply" != "Y" ]] && return 1
  elif [[ "\${DOCKER_SH_AUTO_INSTALL:-0}" != "1" ]]; then
    return 1
  fi
  if ! install_compose; then
    return 1
  fi
  cmd=$(detect_compose_cmd) && echo "$cmd" && return 0
${$tr("init.deploy.m137")}
  return 1
}

manage_show_help() {
${$tr("init.deploy.m138")}
  echo ""
${$tr("init.deploy.m139")}
${$tr("init.deploy.m140")}
  echo ""
${$tr("init.deploy.m141")}
${$tr("init.deploy.m142")}
${$tr("init.deploy.m143")}
${$tr("init.deploy.m144")}
${$tr("init.deploy.m145")}
${$tr("init.deploy.m146")}
  echo ""
${$tr("init.deploy.m147")}
  echo ""
${$tr("init.deploy.m148")}
  echo "  $0 start nginx"
${$tr("init.deploy.m149")}
${$tr("init.deploy.m150")}
${$tr("init.deploy.m151")}
  echo "  $0 stop srs frps frpc"
  echo "  $0 down srs frps frpc"
  echo "  $0 restart nginx mongo"
${$tr("init.deploy.m152")}
${$tr("init.deploy.m153")}
  echo "  $0 -t start all"
  echo "  $0 list"
}

manage_parse_opts() {
  local args=("$@")
  local out=()
  local i=0
  COMPOSE_FILE="\${ROOT}/docker-compose.yml"
  FORCE_BUILD=false

  while [[ $i -lt \${#args[@]} ]]; do
    local a="\${args[$i]}"
    case "$a" in
      -h|--help)
        manage_show_help
        exit 0
        ;;
      -f|--file|-f=*|--file=*)
${$tr("init.deploy.m154")}
        exit 1
        ;;
      -d|--dev)
        COMPOSE_FILE="\${ROOT}/docker-compose.dev.yml"
${$tr("init.deploy.m155")}
        (( i++ )) || true
        ;;
      -t|--test)
        COMPOSE_FILE="\${ROOT}/docker-compose.test.yml"
${$tr("init.deploy.m155")}
        (( i++ )) || true
        ;;
      -p|--prod)
        if [[ -f "\${ROOT}/docker-compose.prod.yml" ]]; then
          COMPOSE_FILE="\${ROOT}/docker-compose.prod.yml"
        elif [[ -f "\${ROOT}/docker-compose.yml" ]]; then
          COMPOSE_FILE="\${ROOT}/docker-compose.yml"
        else
${$tr("init.deploy.m156")}
          exit 1
        fi
        (( i++ )) || true
        ;;
      --build)
        FORCE_BUILD=true
        (( i++ )) || true
        ;;
      *)
        out+=("$a")
        (( i++ )) || true
        ;;
    esac
  done

  REMAINING_ARGS=("\${out[@]}")
}

get_compose_project_name() {
  local name_line
  name_line=$(grep -E '^name:[[:space:]]' "$COMPOSE_FILE" 2>/dev/null | head -1)
  if [[ -n "$name_line" ]]; then
    echo "$name_line" | sed 's/^name:[[:space:]]*//;s/[[:space:]]*$//'
    return
  fi
  basename "$(cd "$(dirname "$COMPOSE_FILE")" && pwd)"
}

get_all_services() {
  local in_services=false
  local list=()
  while IFS= read -r line; do
    if [[ "$line" =~ ^[[:space:]]*services:[[:space:]]*$ ]]; then
      in_services=true
      continue
    fi
    if [[ "$in_services" == true ]]; then
      if [[ "$line" =~ ^(networks|volumes)[[:space:]]*: ]]; then
        break
      fi
      if [[ "$line" =~ ^[[:space:]]{2}([a-z0-9-]+): ]]; then
        local name="\${BASH_REMATCH[1]}"
        [[ -n "$name" ]] && list+=("$name")
      fi
    fi
  done < "$COMPOSE_FILE"
  printf '%s\\n' "\${list[@]}" | sort -u
}

get_service_profile() {
  local service="$1"
  local in_block=0
  local need_next=0
  while IFS= read -r line; do
    if [[ "$line" =~ ^[[:space:]]{2}"\${service}":[[:space:]]*$ ]]; then
      in_block=1
      continue
    fi
    if (( in_block )); then
      [[ "$line" =~ ^[[:space:]]*# ]] && continue
      if [[ "$line" =~ ^([[:space:]]*)(.) ]]; then
        local indent=\${#BASH_REMATCH[1]}
        local first="\${BASH_REMATCH[2]}"
        if (( indent <= 2 )) && [[ "$first" =~ [a-zA-Z] ]]; then
          break
        fi
      fi
      if [[ "$line" =~ ^[[:space:]]*profiles:[[:space:]]* ]]; then
        need_next=1
        continue
      fi
      if (( need_next )) && [[ "$line" =~ ^[[:space:]]+-[[:space:]]+([a-z0-9-]+) ]]; then
        echo "\${BASH_REMATCH[1]}"
        return 0
      fi
    fi
  done < "$COMPOSE_FILE"
  return 1
}

filter_compose_output() {
  local line
  while IFS= read -r line; do
    [[ "$line" =~ [Ww]arning ]] && continue
    [[ "$line" == *"level=warning"* ]] && continue
    [[ "$line" == *"No services to build"* ]] && continue
    [[ "$line" == *"a network with name"* ]] && continue
    [[ "$line" == *"exists but was not created"* ]] && continue
    [[ "$line" == *"external: true"* ]] && continue
    [[ "$line" =~ ^[[:space:]]*Set[[:space:]] ]] && continue
    [[ "$line" == *"already exists"* ]] && continue
    printf '%s\\n' "$line"
  done
  return 0
}

show_progress_spinner() {
${$tr("init.deploy.m157")}
  local spinner=("◐" "◓" "◑" "◒")
  local i=0
  while true; do
    printf "\\r\${YELLOW}%s  %s\${NC}" "\${spinner[$i]}" "$msg" >&2
    i=$(((i + 1) % \${#spinner[@]}))
    sleep 0.2
  done
}

run_compose() {
  ensure_compose_interpolation_env
  local compose_dir
  compose_dir="$(cd "$(dirname "$COMPOSE_FILE")" && pwd)"
  local compose_file_abs="\${compose_dir}/$(basename "$COMPOSE_FILE")"

  local arr=()
  if [[ "$COMPOSE_CMD" == "docker compose" ]]; then
    arr=(docker compose --project-directory "$compose_dir" -f "$compose_file_abs")
  else
    arr=(docker-compose --project-directory "$compose_dir" -f "$compose_file_abs")
  fi
  local p
  for p in "\${COMPOSE_PROFILES[@]:-}"; do
    [[ -n "$p" ]] && arr+=(--profile "$p")
  done
  if [[ "\${1:-}" == "build" ]]; then
    arr+=(build -q "\${@:2}")
  elif [[ "\${1:-}" == "up" ]]; then
    arr+=(--progress quiet "$@")
  else
    arr+=("$@")
  fi

  if [[ "\${1:-}" == "exec" ]] || [[ "\${1:-}" == "logs" ]] || [[ "\${1:-}" == "stop" ]] || [[ "\${1:-}" == "restart" ]] || [[ "\${1:-}" == "down" ]]; then
    (cd "$compose_dir" && "\${arr[@]}")
    return
  fi

  if [[ "\${1:-}" == "up" ]]; then
${$tr("init.deploy.m158")}
    local spinner_pid=$!
    local compose_output
    set +e
    compose_output=$((cd "$compose_dir" && "\${arr[@]}") 2>&1)
    local compose_exit=$?
    set -e
    set +e
    kill $spinner_pid 2>/dev/null || true
    wait $spinner_pid 2>/dev/null || true
    set -e
    printf "\\r%\${COLUMNS:-80}s\\r" "" >&2
    if [[ -n "$compose_output" ]]; then
      if [[ $compose_exit -eq 0 ]]; then
        printf '%s\\n' "$compose_output" | filter_compose_output
      else
        printf '%s\\n' "$compose_output"
      fi
    elif [[ $compose_exit -ne 0 ]]; then
${$tr("init.deploy.m159")}
    fi
    return $compose_exit
  fi

  (cd "$compose_dir" && "\${arr[@]}") 2>&1 | filter_compose_output
  return "\${PIPESTATUS[0]:-0}"
}

handle_list() {
${$tr("init.deploy.m160")}
  get_all_services | while read -r s; do
    [[ -n "$s" ]] && echo "  - $s"
  done
}

set_profiles_for_services() {
  COMPOSE_PROFILES=()
  local svcs=("$@")
  local all=()
  if [[ "\${svcs[*]}" == "all" ]] || [[ \${#svcs[@]} -eq 0 ]]; then
    while read -r s; do [[ -n "$s" ]] && all+=("$s"); done < <(get_all_services)
    svcs=("\${all[@]}")
  fi
  local seen=""
  local p
  for s in "\${svcs[@]}"; do
    p=$(get_service_profile "$s" 2>/dev/null) || true
    if [[ -n "$p" ]] && [[ " $seen " != *" $p "* ]]; then
      seen=" $seen $p "
      COMPOSE_PROFILES+=("$p")
    fi
  done
}

get_effective_services() {
  ensure_compose_interpolation_env
  local arr=()
  if [[ "\${COMPOSE_CMD:-}" == "docker compose" ]]; then
    arr=(docker compose -f "$COMPOSE_FILE")
  else
    arr=(docker-compose -f "$COMPOSE_FILE")
  fi
  local p
  for p in "\${COMPOSE_PROFILES[@]:-}"; do
    [[ -n "$p" ]] && arr+=(--profile "$p")
  done
  arr+=(config --services)
  "\${arr[@]}" 2>/dev/null || true
}

get_services_without_profile() {
  local s
  while read -r s; do
    [[ -z "$s" ]] && continue
    if ! get_service_profile "$s" >/dev/null 2>&1; then
      echo "$s"
    fi
  done < <(get_all_services)
}

get_services_with_profile() {
  local s
  while read -r s; do
    [[ -z "$s" ]] && continue
    if get_service_profile "$s" >/dev/null 2>&1; then
      echo "$s"
    fi
  done < <(get_all_services)
}

get_running_services() {
  ensure_compose_interpolation_env
  local compose_dir compose_file_abs
  compose_dir="$(cd "$(dirname "$COMPOSE_FILE")" && pwd)"
  compose_file_abs="\${compose_dir}/$(basename "$COMPOSE_FILE")"
  local arr=()
  if [[ "\${COMPOSE_CMD:-}" == "docker compose" ]]; then
    arr=(docker compose --project-directory "$compose_dir" -f "$compose_file_abs")
  else
    arr=(docker-compose --project-directory "$compose_dir" -f "$compose_file_abs")
  fi
  local p
  for p in "\${COMPOSE_PROFILES[@]:-}"; do
    [[ -n "$p" ]] && arr+=(--profile "$p")
  done
  arr+=(ps --services)
  (cd "$compose_dir" && "\${arr[@]}") || true
}

get_project_container_ids() {
  ensure_compose_interpolation_env
  local compose_dir compose_file_abs
  compose_dir="$(cd "$(dirname "$COMPOSE_FILE")" && pwd)"
  compose_file_abs="\${compose_dir}/$(basename "$COMPOSE_FILE")"
  local arr=()
  if [[ "\${COMPOSE_CMD:-}" == "docker compose" ]]; then
    arr=(docker compose --project-directory "$compose_dir" -f "$compose_file_abs")
  else
    arr=(docker-compose --project-directory "$compose_dir" -f "$compose_file_abs")
  fi
  local p
  for p in "\${COMPOSE_PROFILES[@]:-}"; do
    [[ -n "$p" ]] && arr+=(--profile "$p")
  done
  arr+=(ps -q)
  (cd "$compose_dir" && "\${arr[@]}") 2>/dev/null || true
}

handle_ps() {
  set +e
  local target="\${1:-all}"
  set_profiles_for_services "$target" || true
  local out
  out=$(run_compose ps 2>&1) || true
  local non_empty
  non_empty=$(printf '%s' "$out" | grep -c . 2>/dev/null || true)
  set -e
  if [[ "\${non_empty:-0}" -le 1 ]]; then
${$tr("init.deploy.m161")}
    return
  fi
  printf '%s\\n' "$out"
  echo ""
}

prepare_mediamtx_config_for_start() {
  local target="$ROOT/runtime/mediamtx/mediamtx.yml"
  local example=""
  local s
  local want=0
  for s in "$@"; do
    [[ "$s" == "mediamtx" ]] && want=1
  done
  [[ "$want" -eq 1 ]] || return 0
  grep -Eq '(^|[[:space:]])(\\./)?runtime/mediamtx/mediamtx\\.yml(:|[[:space:]]|$)' "$COMPOSE_FILE" || return 0
  if [[ -f "$target" ]]; then
    return 0
  fi
  if [[ -d "$target" ]]; then
    if rmdir "$target" 2>/dev/null; then
${$tr("init.deploy.m259")}
    else
${$tr("init.deploy.m260")}
      return 1
    fi
  fi
  if [[ -f "$ROOT/mediamtx.yml.example" ]]; then
    example="$ROOT/mediamtx.yml.example"
  elif [[ -f "$ROOT/runtime/mediamtx/mediamtx.yml.example" ]]; then
    example="$ROOT/runtime/mediamtx/mediamtx.yml.example"
  fi
  if [[ -z "$example" ]]; then
${$tr("init.deploy.m261")}
    return 1
  fi
  mkdir -p "$ROOT/runtime/mediamtx"
  cp "$example" "$target"
${$tr("init.deploy.m262")}
}

handle_start() {
  if [[ $# -eq 0 ]]; then
${$tr("init.deploy.m162")}
    exit 1
  fi
  local start_all=false start_all_with_profiles=false start_profile_only=false
  if [[ $# -eq 1 && "$1" == "all" ]]; then
    start_all=true
  elif [[ $# -eq 2 && "$1" == "all" && "$2" == "--profile" ]]; then
    start_all=true
    start_all_with_profiles=true
  elif [[ $# -eq 1 && "$1" == "--profile" ]]; then
    start_all=true
    start_profile_only=true
  fi
  if [[ "$start_all" == true ]]; then
    set +e
    local all_svcs
    if [[ "$start_all_with_profiles" == true ]]; then
      set_profiles_for_services "all" || true
      all_svcs=($(get_effective_services)) || true
    elif [[ "$start_profile_only" == true ]]; then
      set_profiles_for_services "all" || true
      all_svcs=($(get_services_with_profile)) || true
    else
      COMPOSE_PROFILES=()
      all_svcs=($(get_services_without_profile)) || true
    fi
    set -e
${$tr("init.deploy.m163")}
    local s
    for s in "\${all_svcs[@]}"; do
      if [[ "$s" == "mongo" ]]; then
        require_real_mongo_password
        break
      fi
    done
    local build_opt=()
    [[ "$FORCE_BUILD" == true ]] && build_opt=(--build)
    local compose_dir compose_file_abs arr svc pid out ex p
    compose_dir="$(cd "$(dirname "$COMPOSE_FILE")" && pwd)"
    compose_file_abs="\${compose_dir}/$(basename "$COMPOSE_FILE")"
    if [[ "$COMPOSE_CMD" == "docker compose" ]]; then
      arr=(docker compose --project-directory "$compose_dir" -f "$compose_file_abs")
    else
      arr=(docker-compose --project-directory "$compose_dir" -f "$compose_file_abs")
    fi
    for p in "\${COMPOSE_PROFILES[@]:-}"; do
      [[ -n "$p" ]] && arr+=(--profile "$p")
    done
    arr+=(--progress quiet up -d "\${build_opt[@]}")
    ensure_compose_interpolation_env
    for svc in "\${all_svcs[@]}"; do
      [[ -z "$svc" ]] && continue
${$tr("init.deploy.m164")}
      pid=$!
      set +e
      out=$(cd "$compose_dir" && "\${arr[@]}" "$svc" 2>&1)
      ex=$?
      set -e
      kill $pid 2>/dev/null || true
      wait $pid 2>/dev/null || true
      printf "\\r%\${COLUMNS:-80}s\\r" "" >&2
      if [[ $ex -eq 0 ]]; then
${$tr("init.deploy.m165")}
        [[ -n "$out" ]] && printf '%s\\n' "$out" | filter_compose_output
      else
${$tr("init.deploy.m166")}
        [[ -n "$out" ]] && printf '%s\\n' "$out"
      fi
    done
  else
${$tr("init.deploy.m167")}
    prepare_mediamtx_config_for_start "$@" || exit 1
    local has_any_profile=false s
    for s in "$@"; do
      if [[ "$s" == "mongo" ]]; then
        require_real_mongo_password
      fi
      if get_service_profile "$s" >/dev/null 2>&1; then
        has_any_profile=true
        break
      fi
    done
    for s in "$@"; do
      if [[ "$s" == "mongo" ]]; then
        require_real_mongo_password
        break
      fi
    done
    local build_opt=()
    [[ "$FORCE_BUILD" == true ]] && build_opt=(--build)
    if [[ "$has_any_profile" == false ]]; then
      COMPOSE_PROFILES=()
      ensure_compose_interpolation_env
      if [[ "$COMPOSE_MONGO_PW_USING_PLACEHOLDER" -eq 1 ]]; then
        run_compose up -d --no-deps "\${build_opt[@]}" "$@"
      else
        run_compose up -d "\${build_opt[@]}" "$@"
      fi
    else
      set_profiles_for_services "$@"
      run_compose up -d "\${build_opt[@]}" --no-deps "$@"
    fi
  fi
  if [[ "$FORCE_BUILD" == true ]]; then
${$tr("init.deploy.m168")}
    docker image prune -f
  fi
  echo ""
  handle_ps "all"
}

handle_stop() {
  if [[ $# -eq 0 ]]; then
${$tr("init.deploy.m169")}
    exit 1
  fi
  if [[ $# -eq 1 && "$1" == "all" ]]; then
${$tr("init.deploy.m170")}
    set +e
    set_profiles_for_services "all" || true
    local svcs
    svcs=($(get_running_services)) || true
    set -e
    if [[ \${#svcs[@]} -eq 0 ]]; then
${$tr("init.deploy.m171")}
      return 0
    fi
    local svc
    for svc in "\${svcs[@]}"; do
      [[ -z "$svc" ]] && continue
${$tr("init.deploy.m172")}
      set_profiles_for_services "$svc" || true
      run_compose stop "$svc"
    done
  else
${$tr("init.deploy.m173")}
    set_profiles_for_services "$@"
    run_compose stop "$@"
  fi
}

handle_restart() {
  if [[ $# -eq 0 ]]; then
${$tr("init.deploy.m174")}
    exit 1
  fi
  if [[ $# -eq 1 && "$1" == "all" ]]; then
${$tr("init.deploy.m175")}
    set +e
    set_profiles_for_services "all" || true
    local svcs
    svcs=($(get_running_services)) || true
    set -e
    if [[ \${#svcs[@]} -eq 0 ]]; then
${$tr("init.deploy.m171")}
      return 0
    fi
    local svc
    for svc in "\${svcs[@]}"; do
      [[ -z "$svc" ]] && continue
${$tr("init.deploy.m176")}
      set_profiles_for_services "$svc" || true
      run_compose restart "$svc"
    done
  else
${$tr("init.deploy.m177")}
    set_profiles_for_services "$@"
    run_compose restart "$@"
  fi
  echo ""
  handle_ps "all"
}

handle_build() {
  local target="\${1:-}"
  if [[ -z "$target" ]]; then
${$tr("init.deploy.m178")}
    exit 1
  fi
  if [[ "$target" == "all" ]]; then
${$tr("init.deploy.m179")}
    set +e
    set_profiles_for_services "all" || true
    run_compose build
    set -e
  else
${$tr("init.deploy.m180")}
    set_profiles_for_services "$target"
    run_compose build "$target"
  fi
${$tr("init.deploy.m181")}
  docker image prune -f
${$tr("init.deploy.m182")}
}

handle_up() {
  handle_start "$@"
}


remove_built_named_images() {
  local cfg img
  cfg="$(compose config --format json 2>/dev/null)" || return 0
  [[ -n "$cfg" ]] || return 0
  while IFS= read -r img; do
    [[ -n "$img" ]] || continue
    docker rmi -f "$img" >/dev/null 2>&1 || true
  done < <(python3 -c '
import json, sys
doc = json.load(sys.stdin)
for svc in (doc.get("services") or {}).values():
    if not isinstance(svc, dict):
        continue
    if svc.get("build") and svc.get("image"):
        print(svc.get("image"))
' <<<"$cfg")
}

handle_down() {
  if [[ $# -eq 0 ]]; then
${$tr("init.deploy.m183")}
    exit 1
  fi
  if [[ $# -eq 1 && "$1" == "all" ]]; then
${$tr("init.deploy.m184")}
${$tr("init.deploy.m185")}
    if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
${$tr("init.deploy.m186")}
      return 0
    fi
    set +e
    set_profiles_for_services "all" || true
    run_compose down --rmi local || true
    remove_built_named_images
    set -e
${$tr("init.deploy.m187")}
  else
${$tr("init.deploy.m188")}
${$tr("init.deploy.m189")}
    if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
${$tr("init.deploy.m186")}
      return 0
    fi
    set_profiles_for_services "$@"
    run_compose down "$@"
  fi
}

handle_logs() {
  local target="\${1:-all}"
  if [[ "$target" == "all" ]]; then
${$tr("init.deploy.m190")}
    set +e
    set_profiles_for_services "all" || true
    set -e
    run_compose logs -f
  else
${$tr("init.deploy.m191")}
    set_profiles_for_services "$target"
    run_compose logs -f "$target"
  fi
}

handle_status() {
${$tr("init.deploy.m192")}
  handle_ps "\${1:-all}"
}

handle_images() {
  local target="\${1:-all}"
  if [[ "$target" == "all" ]]; then
${$tr("init.deploy.m193")}
    set +e
    set_profiles_for_services "all" || true
    run_compose images || true
    set -e
  else
${$tr("init.deploy.m194")}
    set_profiles_for_services "$target"
    run_compose images "$target"
  fi
}

handle_exec() {
  local service="\${1:-}"
  if [[ -z "$service" ]]; then
${$tr("init.deploy.m195")}
    exit 1
  fi
  shift
  local cmd=("\${@:-bash}")
  set_profiles_for_services "$service"
${$tr("init.deploy.m196")}
${$tr("init.deploy.m197")}

  run_compose exec -it "$service" "\${cmd[@]}"
}

handle_cp() {
  local src="\${1:-}"
  local dest="\${2:-}"
  if [[ -z "$src" || -z "$dest" ]]; then
${$tr("init.deploy.m198")}
${$tr("init.deploy.m199")}
${$tr("init.deploy.m200")}
    exit 1
  fi
  if [[ "$src" == *:* ]]; then
${$tr("init.deploy.m201")}
  else
${$tr("init.deploy.m202")}
  fi
${$tr("init.deploy.m203")}
${$tr("init.deploy.m204")}
}

handle_prune() {
${$tr("init.deploy.m205")}
  docker image prune -f
${$tr("init.deploy.m206")}
}

handle_rm() {
  local target="\${1:-}"
  if [[ -z "$target" ]]; then
${$tr("init.deploy.m207")}
    exit 1
  fi
  if [[ "$target" == "all" ]]; then
${$tr("init.deploy.m208")}
${$tr("init.deploy.m209")}
    if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
${$tr("init.deploy.m186")}
      return 0
    fi
    set +e
    set_profiles_for_services "all" || true
    run_compose rm -f || true
    set -e
${$tr("init.deploy.m210")}
  else
${$tr("init.deploy.m211")}
    set_profiles_for_services "$target"
    run_compose rm -f "$target"
${$tr("init.deploy.m212")}
  fi
}

handle_rmi() {
  local target="\${1:-}"
  if [[ -z "$target" ]]; then
${$tr("init.deploy.m213")}
    exit 1
  fi
  if [[ "$target" == "all" ]]; then
${$tr("init.deploy.m214")}
${$tr("init.deploy.m215")}
    if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
${$tr("init.deploy.m186")}
      return 0
    fi
    set +e
    set_profiles_for_services "all" || true
    run_compose down --rmi local || true
    remove_built_named_images
    set -e
${$tr("init.deploy.m210")}
  else
${$tr("init.deploy.m216")}
${$tr("init.deploy.m217")}
    if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
${$tr("init.deploy.m186")}
      return 0
    fi
    set_profiles_for_services "$target"
    run_compose down "$target"
    local img
    img=$(run_compose images -q "$target" 2>/dev/null | head -1)
    if [[ -n "$img" ]]; then
      docker rmi -f "$img" 2>/dev/null || true
    fi
${$tr("init.deploy.m210")}
  fi
}

BACKUP_DIR="\${ROOT}/backups"

handle_export() {
  local service="\${1:-}"
  if [[ -z "$service" ]]; then
${$tr("init.deploy.m218")}
    exit 1
  fi
  if [[ "$service" == "all" ]]; then
${$tr("init.deploy.m219")}
    exit 1
  fi
  mkdir -p "$BACKUP_DIR"
  set_profiles_for_services "$service"
  local img
  img=$(run_compose images -q "$service" 2>/dev/null | head -1)
  if [[ -z "$img" ]]; then
    img=$service
  fi
  local ts
  ts=$(date +%Y-%m-%dT%H-%M-%S)
  local out="\${BACKUP_DIR}/\${service}-\${ts}.tar"
${$tr("init.deploy.m220")}
${$tr("init.deploy.m221")}
${$tr("init.deploy.m222")}
}

handle_import() {
  local service="\${1:-}"
  if [[ -z "$service" ]]; then
${$tr("init.deploy.m223")}
    exit 1
  fi
  if [[ "$service" == "all" ]]; then
${$tr("init.deploy.m224")}
    exit 1
  fi
  mkdir -p "$BACKUP_DIR"
  local tarfile=""
  if [[ -f "\${BACKUP_DIR}/\${service}.tar" ]]; then
    tarfile="\${BACKUP_DIR}/\${service}.tar"
  else
    tarfile=$(ls -t "\${BACKUP_DIR}/\${service}"-*.tar 2>/dev/null | head -1)
  fi
  if [[ -z "$tarfile" || ! -f "$tarfile" ]]; then
${$tr("init.deploy.m225")}
    exit 1
  fi
${$tr("init.deploy.m226")}
${$tr("init.deploy.m227")}
${$tr("init.deploy.m228")}
}



is_manage_action() {
  case "$1" in
    list|ps|start|stop|restart|build|up|down|logs|status|images|exec|prune|rm|rmi|export|import|cp)
      return 0
      ;;
    *)
      return 1
      ;;
  esac
}

should_run_manage() {
  local args=("$@")
  local i=0
  local a next
  while [[ $i -lt \${#args[@]} ]]; do
    a="\${args[$i]}"
    case "$a" in
      -h|--help)
        return 1
        ;;
      -d|--dev|-t|--test|-p|--prod|--dry-run|--hook|--install-hook|--build)
        i=$((i + 1))
        ;;
      -f|--force|--file|-f=*|--file=*)
        i=$((i + 1))
        ;;
      -*)
        i=$((i + 1))
        ;;
      *)
        if is_manage_action "$a"; then
          return 0
        fi
        i=$((i + 1))
        ;;
    esac
  done
  return 1
}


manage_main() {
  set +u
  set +o pipefail 2>/dev/null || true
  set -e
  COMPOSE_PROFILES=()
  REMAINING_ARGS=()

  if [[ $# -eq 0 ]] || [[ " $* " == *" --help "* ]] || [[ " $* " == *" -h "* ]]; then
    manage_show_help
    exit 0
  fi

  manage_parse_opts "$@"
  set -- "\${REMAINING_ARGS[@]}"

  if [[ $# -eq 0 ]]; then
    manage_show_help
    exit 0
  fi

  if ! ensure_docker_ready; then
    exit 1
  fi
  COMPOSE_CMD=$(ensure_compose_ready) || {
${$tr("init.deploy.m229")}
    exit 1
  }

  ACTION="$1"
  shift
  SERVICES=("$@")

  case "$ACTION" in
    list)
      handle_list
      ;;
    ps)
      handle_ps "\${SERVICES[0]:-all}"
      ;;
    start)
      if [[ \${#SERVICES[@]} -eq 0 ]]; then
${$tr("init.deploy.m230")}
        exit 1
      fi
      handle_start "\${SERVICES[@]}"
      ;;
    stop)
      if [[ \${#SERVICES[@]} -eq 0 ]]; then
${$tr("init.deploy.m231")}
        exit 1
      fi
      handle_stop "\${SERVICES[@]}"
      ;;
    restart)
      if [[ \${#SERVICES[@]} -eq 0 ]]; then
${$tr("init.deploy.m232")}
        exit 1
      fi
      handle_restart "\${SERVICES[@]}"
      ;;
    build)
      if [[ \${#SERVICES[@]} -eq 0 ]]; then
${$tr("init.deploy.m233")}
        exit 1
      fi
      handle_build "\${SERVICES[0]}"
      ;;
    up)
      if [[ \${#SERVICES[@]} -eq 0 ]]; then
${$tr("init.deploy.m234")}
        exit 1
      fi
      handle_up "\${SERVICES[@]}"
      ;;
    down)
      if [[ \${#SERVICES[@]} -eq 0 ]]; then
${$tr("init.deploy.m235")}
        exit 1
      fi
      handle_down "\${SERVICES[@]}"
      ;;
    logs)
      handle_logs "\${SERVICES[0]:-all}"
      ;;
    status)
      handle_status "\${SERVICES[0]:-all}"
      ;;
    images)
      handle_images "\${SERVICES[0]:-all}"
      ;;
    exec)
      if [[ \${#SERVICES[@]} -eq 0 ]]; then
${$tr("init.deploy.m236")}
        exit 1
      fi
      handle_exec "\${SERVICES[@]}"
      ;;
    prune)
      handle_prune
      ;;
    rm)
      if [[ \${#SERVICES[@]} -eq 0 ]]; then
${$tr("init.deploy.m237")}
        exit 1
      fi
      handle_rm "\${SERVICES[0]}"
      ;;
    rmi)
      if [[ \${#SERVICES[@]} -eq 0 ]]; then
${$tr("init.deploy.m238")}
        exit 1
      fi
      handle_rmi "\${SERVICES[0]}"
      ;;
    export)
      if [[ \${#SERVICES[@]} -eq 0 ]]; then
${$tr("init.deploy.m239")}
        exit 1
      fi
      handle_export "\${SERVICES[0]}"
      ;;
    import)
      if [[ \${#SERVICES[@]} -eq 0 ]]; then
${$tr("init.deploy.m240")}
        exit 1
      fi
      handle_import "\${SERVICES[0]}"
      ;;
    cp)
      if [[ \${#SERVICES[@]} -lt 2 ]]; then
${$tr("init.deploy.m241")}
${$tr("init.deploy.m242")}
${$tr("init.deploy.m243")}
        exit 1
      fi
      handle_cp "\${SERVICES[0]}" "\${SERVICES[1]}"
      ;;
    *)
${$tr("init.deploy.m244")}
${$tr("init.deploy.m245")}
      exit 1
      ;;
  esac
}

deploy_main() {
  parse_args "$@"
  if [[ "$INSTALL_HOOK" -eq 1 ]]; then
    mkdir -p "$DEPLOY_DIR"
    install_hook
    exit 0
  fi

${$tr("init.deploy.m246")}
${$tr("init.deploy.m247")}
${$tr("init.deploy.m248")}

  resolve_compose
  WORK="$(mktemp -d "\${TMPDIR:-/tmp}/deploy-work.XXXXXX")"
  trap cleanup EXIT INT TERM

  if [[ "$DRY_RUN" -eq 0 ]]; then
    mkdir -p "$DEPLOY_DIR"
    acquire_lock
${$tr("init.deploy.m249")}
  else
${$tr("init.deploy.m250")}
  fi

  ensure_deno_deps

  sync_shared_test_nginx

  local pass=1 head now rc=0
  head="$(current_commit)"
  while [[ "$pass" -le "$MAX_PASSES" ]]; do
    if ! deploy_once; then
      rc=1
    fi
    now="$(current_commit)"
    if [[ "$now" == "$head" ]]; then
      break
    fi
${$tr("init.deploy.m251")}
    head="$now"
    pass=$((pass + 1))
  done

  if [[ "$rc" -ne 0 ]]; then
${$tr("init.deploy.m252")}
  fi
${$tr("init.deploy.m253")}
}



prepare_named_start() {
  local a
  local force=0 dry=0
  local names=() opts=()
  START_NAMED=()
  for a in "$@"; do
    case "$a" in
      -f|--force|-f=*|--force=*) force=1 ;;
      --dry-run|--hook|--install-hook) dry=1 ;;
    esac
  done
  [[ "$force" -eq 1 || "$dry" -eq 1 ]] && return 1
  for a in "$@"; do
    case "$a" in
      -*) opts+=("$a") ;;
      *) names+=("$a") ;;
    esac
  done
  [[ \${#names[@]} -eq 0 ]] && return 1
  START_NAMED=()
  if [[ \${#opts[@]} -gt 0 ]]; then
    START_NAMED=("\${opts[@]}")
  fi
  START_NAMED+=(start "\${names[@]}")
  return 0
}

main() {
  if should_run_manage "$@"; then
    manage_main "$@"
    return $?
  fi
  if prepare_named_start "$@"; then
    manage_main "\${START_NAMED[@]}"
    return $?
  fi
  deploy_main "$@"
}

main "$@"
`;
}

#!/usr/bin/env bash
# Fails when the lines a PR adds contain a real-looking Indian mobile number or a personal email.
# Usage: check-personal-info.sh <base-ref>   |   check-personal-info.sh --self-test
# A line that is a true false positive can carry the marker: personal-info-ok
set -euo pipefail

# stdin: unified diff. Prints file:line + the masked value; exit 1 on any hit.
scan() {
  perl -ne '
    if (/^diff --git/) { $hdr = 1; next }
    if (/^@@ -\S+ \+(\d+)/) { $n = $1 - 1; $hdr = 0; next }
    if ($hdr) { $f = $1 if /^\+\+\+ (?:b\/)?(.*)/; next }
    next unless /^\+/; $n++;
    next if /personal-info-ok/ || $f =~ /(package-lock\.json|uv\.lock|yarn\.lock|\.svg)$/;
    my $l = substr($_, 1);
    while ($l =~ /(?<![0-9A-Za-z.])(?:(?:\+|00)?91[ ._-]?|0)?\(?([6-9](?:[ ()._-]{0,3}\d){9})(?![0-9A-Za-z])/g) {
      (my $d = $1) =~ s/\D//g;
      next if $d =~ /^80(65|69)/;                                  # our own business DIDs
      next if $d =~ /^90000/ || $d =~ /(\d)\1{4}/;                 # agreed fakes, repeated digits
      next if $d =~ /^(9876543210|9812345678|9123456789|8123456789)$/;
      print "$f:$n: phone number ending ", substr($d, -3), "\n"; $bad = 1;
    }
    while ($l =~ /[\w.+-]+\@(gmail|hotmail|outlook|yahoo|icloud|live)\.\w+/gi) {
      print "$f:$n: personal email at $1\n"; $bad = 1;
    }
    END { exit($bad ? 1 : 0) }'
}

if [ "${1:-}" = --self-test ]; then
  t() { printf 'diff --git a/x.ts b/x.ts\n+++ b/x.ts\n@@ -0,0 +1 @@\n+%s\n' "$1" | scan >/dev/null && r=ok || r=bad; [ "$r" = "$2" ] || { echo "self-test failed: '$1' gave $r"; exit 1; }; }
  m=97865; n=43127   # joined at run time so this file never holds a full number
  t "placeholder=\"$m $n\"" bad; t "+91$m$n" bad; t "+91-$m-$n" bad; t "tel:0$m$n" bad; t "someone@""gmail.com" bad
  t "${m:0:4} ${m:4}43 127" bad; t "${m:0:3}-${m:3}4-3127" bad; t "$m.$n" bad; t "0091$m$n" bad; t "++ $m$n" bad
  t "$m - $n" bad; t "$m   $n" bad; t "+91 (${m:0:3}) ${m:3}4-3127" bad
  t '9000012345' ok; t '+91 98765 43210' ok; t '918065978000' ok; t 'ts 1796000000123' ok; t 'id a9786543127b' ok; t 'ops@example.com' ok
  t "$m$n personal-info-ok" ok
  printf 'diff --git a/x.ts b/x.ts\n+++ b/x.ts\n@@ -10 +10 @@ f(a = 1 +20)\n+%s\n' "$m$n" | { scan || true; } | grep -q '^x.ts:10:' || { echo "self-test failed: line number"; exit 1; }
  echo "self-test ok"; exit 0
fi

if git diff --unified=0 "${1:?base ref}...HEAD" | scan; then
  echo "No personal information added."
else
  echo "::error::Personal information in the added lines above. Use words in placeholders and 9000012345 / example.com in tests."
  exit 1
fi

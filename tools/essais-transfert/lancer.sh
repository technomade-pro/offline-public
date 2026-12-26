#!/bin/bash
# Essais du transfert des données sur des émulateurs jetables, ouverts ensemble : lancer.sh DOSSIER API [API…]
#   DOSSIER : lieu de travail (émulateurs, images d'écran, résultats).
#   APK_ANCIEN : code d'avant le transfert, compilé en débogage avec applicationIdSuffix '.proto' et le dossier app/src/debug de cette branche
#   (sans ce qui touche à Transfert). APK_NOUVEAU : cette branche, par gradle assembleDebug -PessaiTransfert.
#   SDK_IMAGES : dossier du SDK où se trouvent les images « default » x86_64 (par défaut ANDROID_HOME).
# Les émulateurs restent ouverts après les essais, pour en refaire un, jusqu'à « touch DOSSIER/arret » ou 90 minutes.
# Un accès donné à /dev/kvm se referme dès qu'un émulateur démarre : lancer un Android par accès (PORT_DEBUT pour un second à côté).
# Image « default » d'Android 8 : sa WebView (com.android.webview) manque dans la liste autorisée de framework-res.apk
# (res/xml/config_webview_packages.xml) ; aucune application à WebView n'y démarre tant que cette liste n'est pas corrigée.
set -u; ICI=$(cd "$(dirname "$0")" && pwd); D=$(realpath "$1"); shift
export ANDROID_HOME=${ANDROID_HOME:-$HOME/Android/Sdk} APK_ANCIEN APK_NOUVEAU; ADB=$ANDROID_HOME/platform-tools/adb; SDK_IMAGES=${SDK_IMAGES:-$ANDROID_HOME}
rm -f "$D"/*/scripts-refuses "$D/fini"
[ -w /dev/kvm ] || { echo "KVM fermé"; exit 2; }
rm -f "$D/arret"; mkdir -p "$D/avd"; port=${PORT_DEBUT:-5582}; E=(); P=()
fermer() { for q in "${P[@]}"; do "$ADB" -s emulator-$q emu kill >/dev/null 2>&1; done; sleep 6; for e in "${E[@]}"; do kill "$e" 2>/dev/null; done; }; trap fermer EXIT
for api in "$@"; do
  a=$D/avd/essai$api.avd; mkdir -p "$a" "$D/$api"; printf 'path=%s\ntarget=android-%s\n' "$a" "$api" > "$D/avd/essai$api.ini"
  cat > "$a/config.ini" <<FIN
AvdId=essai$api
PlayStore.enabled=false
abi.type=x86_64
hw.cpu.arch=x86_64
disk.dataPartition.size=3221225472
hw.camera.back=emulated
hw.camera.front=none
hw.gpu.enabled=yes
hw.keyboard=yes
hw.lcd.density=160
hw.lcd.width=400
hw.lcd.height=800
hw.ramSize=2048
image.sysdir.1=system-images/android-$api/default/x86_64/
tag.id=default
vm.heapSize=256
FIN
  ANDROID_AVD_HOME=$D/avd ANDROID_HOME=$SDK_IMAGES ANDROID_SDK_ROOT=$SDK_IMAGES choom -n 900 -- nice -n 10 "$SDK_IMAGES/emulator/emulator" -avd essai$api -port $port -no-window -no-audio -no-boot-anim -no-snapshot -accel on -cores 2 -gpu swiftshader_indirect -no-metrics > "$D/$api/emulateur.log" 2>&1 &
  E+=($!); P+=($port); port=$((port + 2))
done
# Mémoire : tout s'arrête s'il reste moins de 1 Go.
( while sleep 5; do m=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo); [ "$m" -lt 1000 ] && { echo "mémoire basse ($m Mo) : arrêt" >> "$D/memoire.txt"; for q in "${P[@]}"; do "$ADB" -s emulator-$q emu kill; done; break; }; done ) & M=$!; E+=($M)
i=0; J=()
for api in "$@"; do
  q=${P[$i]}; e=${E[$i]}; i=$((i + 1)); ( R=$D/$api/resultat.txt; : > "$R"
    for _ in $(seq 100); do [ "$("$ADB" -s emulator-$q shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; kill -0 "$e" 2>/dev/null || { echo "émulateur arrêté" >> "$R"; exit 1; }; sleep 3; done; sleep 15
    "$ADB" -s emulator-$q shell 'getprop ro.build.version.release; dumpsys package com.android.webview | grep -m1 versionName' >> "$R"
    for s in "fonctions ancien" "fonctions nouveau" mise-a-jour secours reouverture pannes telephone-neuf; do echo "=== $s $(date +%T)" >> "$R"; set -- $s; PORT_EMU=$q TRAVAIL=$D/$api timeout 1200 node "$ICI/$1.mjs" ${2:-} 2>&1 | stdbuf -oL cut -c1-900 >> "$R"; done; echo "=== fin $(date +%T)" >> "$R" ) & J+=($!)
done
wait "${J[@]}"; echo "essais finis" > "$D/fini"
for _ in $(seq 1080); do [ -e "$D/arret" ] && break; sleep 5; done

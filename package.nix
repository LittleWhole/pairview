{ lib
, buildNpmPackage
, electron
, makeWrapper
, perl
, wl-clipboard
}:

buildNpmPackage rec {
  pname = "pairview";
  version = "0.1.2";

  src = lib.cleanSourceWith {
    src = ./.;
    filter = path: type:
      let base = baseNameOf path;
      in !(builtins.elem base [ "node_modules" "release" "dist" ".git" ]);
  };

  npmDepsHash = "sha256-koOHlzPCoSBGWrfBbqikqY8QRPMR2cHiEj99aw8tG6M=";
  ELECTRON_SKIP_BINARY_DOWNLOAD = "1";
  nativeBuildInputs = [ makeWrapper ];

  buildPhase = ''
    runHook preBuild
    npm run build
    runHook postBuild
  '';

  installPhase = ''
    runHook preInstall
    mkdir -p $out/share/pairview $out/bin $out/share/applications $out/share/icons/hicolor/512x512/apps
    cp -r out package.json resources $out/share/pairview/
    npm prune --omit=dev
    cp -r node_modules $out/share/pairview/
    makeWrapper ${electron}/bin/electron $out/bin/pairview \
      --add-flags "$out/share/pairview" \
      --prefix PATH : ${lib.makeBinPath [ perl wl-clipboard ]}
    cp resources/pairview.desktop $out/share/applications/pairview.desktop
    substituteInPlace $out/share/applications/pairview.desktop \
      --replace-fail "Exec=pairview" "Exec=$out/bin/pairview"
    cp resources/icon.png $out/share/icons/hicolor/512x512/apps/pairview.png
    runHook postInstall
  '';

  meta = {
    description = "Fast paired RAW and JPEG photo viewer";
    mainProgram = "pairview";
    platforms = lib.platforms.linux;
  };
}

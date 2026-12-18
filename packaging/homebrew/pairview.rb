cask "pairview" do
  arch arm: "arm64", intel: "x64"

  version "0.4.0"
  sha256 arm:   "a03b2fa9aa7bab44a7865ff2ad8799184a0ecda1bdd747e3c0fa2d2675d1aef8",
         intel: "71789175c7e73a6b2e4003865afd12f0b72348bf21c89dd91d3194b5431e9041"

  url "https://github.com/LittleWhole/pairview/releases/download/v#{version}/Pairview-#{version}-mac-#{arch}.zip"
  name "Pairview"
  desc "Local-first RAW, JPEG, and general image viewer"
  homepage "https://github.com/LittleWhole/pairview"

  app "Pairview.app"

  caveats <<~EOS
    Pairview is not notarized by Apple. If macOS cannot verify the developer
    and you trust this release, try opening Pairview, then choose Open Anyway
    in System Settings > Privacy & Security.
    If macOS reports damage, see https://github.com/LittleWhole/pairview#install
  EOS

  zap trash: [
    "~/Library/Application Support/pairview",
    "~/Library/Preferences/app.pairview.desktop.plist",
  ]
end

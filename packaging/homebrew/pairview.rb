cask "pairview" do
  arch arm: "arm64", intel: "x64"

  version "0.3.2"
  sha256 arm:   "5af43e95ff949c0bd9a4b8e61ccbb948c0fdd408f8ab356c13e5597b0a495883",
         intel: "bb9716df35883dfb1eb17668b4d0123595030a273acafab0696276af2db6c587"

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

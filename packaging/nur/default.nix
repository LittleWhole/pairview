{ pkgs ? import <nixpkgs> { } }:
{
  pairview = pkgs.callPackage ../nixpkgs/package.nix { };
}

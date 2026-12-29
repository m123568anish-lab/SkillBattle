// Keep the editor and its workers on the application origin.
import { cpSync, copyFileSync } from "node:fs";
const source = new URL("../node_modules/monaco-editor/", import.meta.url);
const target = new URL("../public/qubira-editor/", import.meta.url);
cpSync(new URL("min/vs", source), new URL("vs", target), {recursive:true});
copyFileSync(new URL("LICENSE",source),new URL("LICENSE",target));
copyFileSync(new URL("ThirdPartyNotices.txt",source),new URL("ThirdPartyNotices.txt",target));

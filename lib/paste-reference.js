// src/client/paste-reference.ts
var IMAGE_EXTENSION = /\.(png|jpe?g|gif|webp)$/iu;
function extensionFor(fileName, mediaType) {
  const match = IMAGE_EXTENSION.exec(fileName.trim());
  if (match !== null) {
    const extension = match[1]?.toLowerCase();
    return extension === "jpeg" ? ".jpg" : `.${extension}`;
  }
  switch (mediaType.toLowerCase()) {
    case "image/jpeg":
      return ".jpg";
    case "image/gif":
      return ".gif";
    case "image/webp":
      return ".webp";
    default:
      return ".png";
  }
}
function nextImageLabel(used, fileName, mediaType) {
  const extension = extensionFor(fileName, mediaType);
  for (let index = 1; index <= 1e4; index += 1) {
    const label = `image${index}${extension}`;
    if (!used.has(label)) return label;
  }
  throw new Error("too many pasted image references");
}
function cursorAfterReference(snapshot, source, ref) {
  const occurrence = snapshot.occurrences.find((candidate) => candidate.source === source && candidate.ref === ref);
  if (occurrence === void 0) return void 0;
  const end = occurrence.offset + occurrence.length;
  return snapshot.draft[end] === " " ? end + 1 : end;
}
function serializePastedPath(absolutePath) {
  if (absolutePath === "") throw new Error("pasted image path is empty");
  return absolutePath;
}
export {
  cursorAfterReference,
  nextImageLabel,
  serializePastedPath
};

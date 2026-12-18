/** Give anonymous clipboard images distinct filenames, retaining any user-supplied names. */
export function pastedScreenshots(
  items: ArrayLike<Pick<DataTransferItem, "kind" | "type" | "getAsFile">>,
) {
  const images: File[] = [];
  const now = Date.now();
  Array.from(items).forEach((item, index) => {
    if (
      item.kind !== "file" ||
      !item.type.startsWith("image/") ||
      item.type === "image/svg+xml"
    )
      return;
    const file = item.getAsFile();
    if (!file) return;
    if (file.name && file.name !== "image.png") {
      images.push(file);
      return;
    }
    const ext = file.type.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "png";
    images.push(
      new File([file], `screenshot-${now}-${index}.${ext}`, {
        type: file.type,
      }),
    );
  });
  return images;
}

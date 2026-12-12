// the browser saves a Blob through a temporary link (a download needs the authenticated client, never a plain link)
export const saveBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // a moment later: some browsers cancel the save if the url goes at once
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

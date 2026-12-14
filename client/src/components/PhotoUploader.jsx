import { useState } from "react";
import { api, img } from "../api.jsx";

const MAX_PHOTOS = 8;
const MAX_MB = 5;

// Uploads straight from the browser to Cloudinary with a signature from our API.
async function uploadOne(file, sig) {
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.apiKey);
  form.append("timestamp", sig.timestamp);
  form.append("signature", sig.signature);
  form.append("folder", sig.folder);
  form.append("allowed_formats", sig.allowedFormats);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, {
    method: "POST",
    body: form,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Upload failed");
  return data.secure_url;
}

export default function PhotoUploader({ photos, onChange }) {
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  async function handleFiles(e) {
    const files = [...e.target.files].slice(0, MAX_PHOTOS - photos.length);
    e.target.value = "";
    if (!files.length) return;
    const tooBig = files.find((f) => f.size > MAX_MB * 1024 * 1024);
    if (tooBig) return setError(`${tooBig.name} is larger than ${MAX_MB} MB`);

    setError("");
    try {
      const sig = await api("uploads/sign", { method: "POST" });
      const urls = [];
      for (const [i, file] of files.entries()) {
        setProgress(`Uploading ${i + 1} of ${files.length}…`);
        urls.push(await uploadOne(file, sig));
      }
      onChange([...photos, ...urls]);
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress("");
    }
  }

  const remove = (url) => onChange(photos.filter((p) => p !== url));
  const makeCover = (url) => onChange([url, ...photos.filter((p) => p !== url)]);

  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-stone-700">
        Photos ({photos.length}/{MAX_PHOTOS}) · the first one is the cover
      </span>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((url, i) => (
          <div key={url} className="group relative aspect-[4/3] overflow-hidden rounded-md bg-stone-100">
            <img src={img(url, 300)} alt="" className="h-full w-full object-cover" />
            {i === 0 && (
              <span className="absolute left-1 top-1 rounded bg-emerald-700 px-1.5 text-xs text-white">Cover</span>
            )}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/50 px-1.5 py-1 text-xs text-white">
              {i > 0 ? (
                <button type="button" onClick={() => makeCover(url)} className="hover:underline">
                  Make cover
                </button>
              ) : (
                <span />
              )}
              <button type="button" onClick={() => remove(url)} className="hover:underline">
                Remove
              </button>
            </div>
          </div>
        ))}
        {photos.length < MAX_PHOTOS && (
          <label className="flex aspect-[4/3] cursor-pointer items-center justify-center rounded-md border-2 border-dashed border-stone-300 text-center text-sm text-stone-500 hover:border-emerald-600 hover:text-emerald-700">
            {progress || "+ Add photos"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              disabled={!!progress}
              onChange={handleFiles}
            />
          </label>
        )}
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}

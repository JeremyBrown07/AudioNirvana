"""In-memory artwork processing; source images are never modified."""

from __future__ import annotations

from io import BytesIO

from PIL import Image, ImageCms, ImageOps


DEFAULT_MAX_DIMENSION = 1200
JPEG_QUALITY = 90


def process_artwork(data: bytes, max_dimension: int = DEFAULT_MAX_DIMENSION) -> tuple[bytes, str]:
    """Return artwork bytes and MIME type, raising on processing failure.

    Untagged images are assumed to use sRGB. Alpha-bearing PNGs (including
    palette/tRNS transparency) remain lossless PNGs, even when fully opaque.
    Re-encodes use quality 90 with optimised, progressive JPEG encoding; PNGs
    use the smallest lossless zlib settings.
    """
    limit = int(max_dimension)
    if limit < 1:
        raise ValueError("Artwork maximum dimension must be positive")

    with Image.open(BytesIO(data)) as source:
        source.load()
        source_format = source.format
        has_alpha = "A" in source.getbands() or "transparency" in source.info
        keep_png = source_format == "PNG" and has_alpha
        icc = source.info.get("icc_profile")
        orientation = source.getexif().get(274, 1)
        image = ImageOps.exif_transpose(source)
        needs_resize = max(image.size) > limit

        # Preserve JPEG compression exactly when no transformation is needed.
        # Tagged images are converted through their profile, never just relabelled.
        if (source_format == "JPEG" and image.mode == "RGB"
                and orientation == 1 and not needs_resize and not icc):
            return data, "image/jpeg"

        # Likewise, avoid needless recompression of untagged RGB/RGBA PNGs.
        if (keep_png and image.mode in ("RGB", "RGBA")
                and orientation == 1 and not needs_resize and not icc):
            return data, "image/png"

        alpha = image.convert("RGBA").getchannel("A") if keep_png else None
        if icc:
            input_profile = ImageCms.ImageCmsProfile(BytesIO(icc))
            output_profile = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB"))
            # LittleCMS needs the source colour mode, notably CMYK or LAB,
            # rather than RGB values obtained before profile conversion.
            colour = image
            if colour.mode == "LA":
                colour = colour.getchannel("L")
            elif colour.mode not in ("RGB", "CMYK", "LAB", "L"):
                colour = colour.convert("RGB")
            image = ImageCms.profileToProfile(
                colour, input_profile, output_profile, outputMode="RGB"
            )
            output_icc = output_profile.tobytes()
        else:
            image = image.convert("RGB")
            output_icc = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
        if alpha is not None:
            image.putalpha(alpha)
        if needs_resize:
            image.thumbnail((limit, limit), Image.Resampling.LANCZOS)

        # Do not carry stale EXIF orientation or source colour-space metadata.
        image.info.clear()
        output = BytesIO()
        if keep_png:
            image.save(output, format="PNG", icc_profile=output_icc, optimize=True)
            return output.getvalue(), "image/png"
        image.save(output, format="JPEG", quality=JPEG_QUALITY, optimize=True,
                   progressive=True, icc_profile=output_icc)
        return output.getvalue(), "image/jpeg"

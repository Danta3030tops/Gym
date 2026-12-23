"""The preregister page's four pictures from the finished stills: python3 stills/web.py <folder with hero.a.png, bar-1.a.png ...>
The floor shadow fades out before the picture ends and is smoothed, so no edge shows on the page."""
import os, sys, numpy as np
from PIL import Image, ImageFilter
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../public/preregister/'); s = lambda t: np.clip(t, 0, 1)**2 * (3 - 2 * np.clip(t, 0, 1))
for n in ('hero', 'bar-1', 'bar-2', 'bar-3'):
    A = np.asarray(Image.open(os.path.join(sys.argv[1], n + '.a.png')).convert('RGBA')).astype(float); al = A[:, :, 3]; h, w = al.shape; im = lambda a: Image.fromarray(a.clip(0, 255).astype(np.uint8), 'L')
    x = np.minimum(np.arange(w), w - 1 - np.arange(w))[None, :] / w; y = (h - 1 - np.arange(h))[:, None] / h; solid = np.clip((al - 200) / 40, 0, 1)
    G = np.exp(-(np.arange(-10, 11) / 4.)**2 / 2); blur = lambda a: np.apply_along_axis(np.convolve, 1, np.apply_along_axis(np.convolve, 0, a, G, 'same'), G, 'same')
    out = 1 - np.asarray(im((al > 150) * 255.).filter(ImageFilter.MaxFilter(5))) / 255.; sh = blur(al * out) / np.maximum(blur(out), 1e-6); sh = al * (1 - out) + sh * out # only the shadow is blurred, never the person into it
    sh = np.maximum(0, sh - 9 * out) * s(x / .2) * s(y / .06); A[:, :, 3] = al * solid + sh * (1 - solid); A[(out > 0) & (al < 120), :3] = (30, 25, 22)
    Image.fromarray((A + .5).clip(0, 255).astype(np.uint8), 'RGBA').save(D + n + '.webp', quality=89, method=6, alpha_quality=100); print(n, os.path.getsize(D + n + '.webp'))

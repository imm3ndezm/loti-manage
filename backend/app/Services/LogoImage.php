<?php

namespace App\Services;

use GdImage;
use RuntimeException;

/**
 * Convierte el logo subido a WebP y lo reduce, para que cargue rápido en el celular.
 *
 * Volver a dibujar la imagen también descarta cualquier otra cosa que traiga el archivo.
 */
class LogoImage
{
    // El tamaño más grande en pantalla es 64px; alcanza para pantallas de alta densidad y los recibos.
    private const MAX_SIDE = 512;

    private const QUALITY = 85;

    /**
     * @return string|null El contenido WebP, o null si el archivo no es una imagen legible.
     */
    public function toWebp(string $contents): ?string
    {
        $source = @imagecreatefromstring($contents);

        if (! $source) {
            return null;
        }

        $image = $this->resize($source);

        ob_start();
        $converted = imagewebp($image, null, self::QUALITY);
        $webp = ob_get_clean();

        if (! $converted || ! $webp) {
            throw new RuntimeException('No se pudo convertir el logo a WebP.');
        }

        return $webp;
    }

    private function resize(GdImage $source): GdImage
    {
        $width = imagesx($source);
        $height = imagesy($source);
        $scale = min(1, self::MAX_SIDE / max($width, $height));
        $newWidth = max(1, (int) round($width * $scale));
        $newHeight = max(1, (int) round($height * $scale));

        $image = imagecreatetruecolor($newWidth, $newHeight);

        // Conserva el fondo transparente de los PNG.
        imagealphablending($image, false);
        imagesavealpha($image, true);
        imagecopyresampled($image, $source, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);

        return $image;
    }
}

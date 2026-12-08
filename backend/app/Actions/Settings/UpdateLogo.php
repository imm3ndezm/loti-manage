<?php

namespace App\Actions\Settings;

use App\Enums\SettingKey;
use App\Services\LogoImage;
use App\Services\Settings;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class UpdateLogo
{
    public function __construct(private LogoImage $image, private Settings $settings) {}

    /**
     * Sin archivo, quita el logo.
     */
    public function handle(?UploadedFile $file): void
    {
        $old = $this->settings->get(SettingKey::CompanyLogo);
        $new = $file ? $this->store($file) : null;

        $this->settings->update([SettingKey::CompanyLogo->value => $new]);

        // Al final: si algo falla antes, el logo anterior sigue funcionando.
        if ($old) {
            Storage::delete($old);
        }
    }

    private function store(UploadedFile $file): string
    {
        $webp = $this->image->toWebp($file->getContent());

        if ($webp === null) {
            throw ValidationException::withMessages(['logo' => 'No se pudo leer la imagen. Pruebe con otro archivo.']);
        }

        // Un nombre nuevo cada vez, para que el navegador no muestre el logo anterior.
        $path = 'logos/'.Str::lower(Str::random(20)).'.webp';

        if (! Storage::put($path, $webp)) {
            throw new RuntimeException('No se pudo guardar el logo.');
        }

        return $path;
    }
}

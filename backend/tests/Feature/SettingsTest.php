<?php

use App\Enums\SettingKey;
use App\Models\AuditLog;
use App\Models\User;
use App\Services\Settings;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('local');
    $this->admin = officeUser();
});

it('starts with the values of the business rules', function () {
    $this->actingAs($this->admin, 'web')->getJson('/api/settings')->assertOk()->assertExactJson(['data' => [
        'company_name' => 'LotiManage',
        'bank_account' => null,
        'overdue_charges_for_cut_off' => 3,
        'unread_months_for_urgent_alert' => 2,
        'months_for_estimate' => 3,
        'idle_minutes' => 120,
        'logo_url' => null,
    ]]);
});

it('saves the settings and records only what changed', function () {
    $this->actingAs($this->admin, 'web')
        ->patchJson('/api/settings', ['company_name' => 'Agua Clara', 'idle_minutes' => 60, 'months_for_estimate' => 3])
        ->assertOk()->assertJsonPath('data.idle_minutes', 60);

    $logs = AuditLog::query()->where('auditable_type', 'setting')->orderBy('id')->get();
    expect($logs)->toHaveCount(2)
        ->and($logs[1]->old_values)->toBe(['idle_minutes' => 120])
        ->and($logs[1]->new_values)->toBe(['idle_minutes' => 60])
        ->and($logs[1]->user_id)->toBe($this->admin->id);
});

it('validates the settings', function (array $input) {
    $this->actingAs($this->admin, 'web')->patchJson('/api/settings', $input)
        ->assertJsonValidationErrors(array_key_first($input));
})->with([
    [['company_name' => '']],
    [['idle_minutes' => 14]],
    [['idle_minutes' => 481]],
    [['overdue_charges_for_cut_off' => 0]],
    [['months_for_estimate' => 'tres']],
]);

it('shows only the name and logo without a session, never the bank account', function () {
    app(Settings::class)->update(['company_name' => 'Agua Clara', 'bank_account' => 'Banco 123-456']);

    $this->getJson('/api/company')->assertOk()
        ->assertExactJson(['data' => ['name' => 'Agua Clara', 'logo_url' => null]]);
    $this->getJson('/api/settings')->assertUnauthorized();
    $this->get('/api/company/logo')->assertNotFound();
});

it('converts the logo to a small WebP and replaces the old one', function (string $file) {
    $this->actingAs($this->admin, 'web');

    $first = $this->post('/api/settings/logo', ['logo' => UploadedFile::fake()->image($file, 1600, 800)])
        ->assertOk()->json('data.logo_url');

    $response = $this->get($first)->assertOk()->assertHeader('Content-Type', 'image/webp');
    expect($response->headers->get('Cache-Control'))->toContain('public')->toContain('immutable')
        ->and(getimagesizefromstring($response->getContent()))
        ->toMatchArray([0 => 512, 1 => 256, 'mime' => 'image/webp']);

    $second = $this->post('/api/settings/logo', ['logo' => UploadedFile::fake()->image($file, 50, 50)])->json('data.logo_url');
    expect($second)->not->toBe($first)->and(Storage::files('logos'))->toHaveCount(1);

    $this->deleteJson('/api/settings/logo')->assertOk()->assertJsonPath('data.logo_url', null);
    expect(Storage::files('logos'))->toBeEmpty();
})->with(['logo.png', 'logo.jpg']);

it('keeps the transparent background of the logo', function () {
    $png = imagecreatetruecolor(20, 20);
    imagesavealpha($png, true);
    imagefill($png, 0, 0, imagecolorallocatealpha($png, 0, 0, 0, 127));
    ob_start();
    imagepng($png);

    $url = $this->actingAs($this->admin, 'web')
        ->post('/api/settings/logo', ['logo' => UploadedFile::fake()->createWithContent('logo.png', ob_get_clean())])
        ->assertOk()->json('data.logo_url');

    $webp = imagecreatefromstring($this->get($url)->getContent());
    expect(imagecolorsforindex($webp, imagecolorat($webp, 10, 10))['alpha'])->toBe(127);
});

it('rejects other files as a logo', function (UploadedFile $file) {
    $this->actingAs($this->admin, 'web')->withHeader('Accept', 'application/json')
        ->post('/api/settings/logo', ['logo' => $file])->assertJsonValidationErrors('logo');

    expect(Storage::allFiles())->toBeEmpty();
})->with([
    'svg' => fn () => UploadedFile::fake()->createWithContent('logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'),
    'text named png' => fn () => UploadedFile::fake()->createWithContent('logo.png', 'hola'),
    'over 1 MB' => fn () => UploadedFile::fake()->image('logo.png')->size(1025),
    'too many pixels' => fn () => UploadedFile::fake()->image('logo.png', 4001, 10),
]);

it('ends an idle session after the configured time', function (int $minutes, bool $open) {
    $this->useDatabaseSessions();
    app(Settings::class)->update([SettingKey::IdleMinutes->value => 30]);

    $session = $this->asBrowser()
        ->postJson('/api/login', ['username' => User::factory()->create()->username, 'password' => 'password'])
        ->assertOk()->getCookie(config('session.cookie'))->getValue();

    $this->asBrowser($session)->getJson('/api/user')->assertOk()->assertJsonPath('idle_minutes', 30);

    DB::table('sessions')->update(['last_activity' => now()->subMinutes($minutes)->timestamp]);

    $response = $this->asBrowser($session)->getJson('/api/user');
    $open ? $response->assertOk() : $response->assertUnauthorized();
})->with([[29, true], [31, false]]);

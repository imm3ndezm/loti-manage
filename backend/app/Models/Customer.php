<?php

namespace App\Models;

use App\Enums\DocumentType;
use App\Observers\AuditObserver;
use Database\Factories\CustomerFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Propietario o responsable de pago.
 */
#[Fillable(['full_name', 'document_type', 'document_number', 'phone', 'email'])]
#[ObservedBy(AuditObserver::class)]
class Customer extends Model
{
    /** @use HasFactory<CustomerFactory> */
    use HasFactory;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = ['email' => null];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['document_type' => DocumentType::class];
    }

    public function ownedLots(): HasMany
    {
        return $this->hasMany(Lot::class, 'owner_id');
    }

    public function paidLots(): HasMany
    {
        return $this->hasMany(Lot::class, 'payer_id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /**
     * Por cualquier parte del nombre, sin distinguir tildes ni mayúsculas.
     */
    #[Scope]
    protected function nameContains(Builder $query, string $search): void
    {
        $query->whereRaw('search_text(full_name) LIKE search_text(?)', ['%'.addcslashes($search, '%_\\').'%']);
    }

    /**
     * Por nombre, documento o teléfono; estos dos, con o sin guiones.
     */
    #[Scope]
    protected function search(Builder $query, string $search): void
    {
        $query->where(function (Builder $query) use ($search) {
            $query->nameContains($search);

            $compact = strtoupper(preg_replace('/[^a-z0-9]/i', '', $search));

            if ($compact !== '') {
                $query->orWhereRaw("replace(document_number, '-', '') LIKE ?", ["%{$compact}%"])
                    ->orWhereRaw("replace(phone, '-', '') LIKE ?", ["%{$compact}%"]);
            }
        });
    }
}

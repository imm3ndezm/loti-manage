<?php

namespace App\Models;

use App\Enums\AlertResolution;
use App\Enums\AlertStatus;
use App\Enums\AlertType;
use App\Observers\AuditObserver;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

#[Fillable(['type', 'status', 'reading_id', 'resolution', 'resolved_by', 'resolved_at'])]
#[ObservedBy(AuditObserver::class)]
class LotAlert extends Model
{
    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => AlertStatus::Open->value,
        'resolution' => null,
        'resolved_by' => null,
        'resolved_at' => null,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => AlertType::class,
            'status' => AlertStatus::class,
            'resolution' => AlertResolution::class,
            'resolved_at' => 'immutable_datetime',
        ];
    }

    #[Scope]
    protected function open(Builder $query): void
    {
        $query->where('status', AlertStatus::Open);
    }

    public function resolve(AlertResolution $resolution): void
    {
        $this->update([
            'status' => AlertStatus::Resolved,
            'resolution' => $resolution,
            'resolved_by' => Auth::id(),
            'resolved_at' => now(),
        ]);
    }
}

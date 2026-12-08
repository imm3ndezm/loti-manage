<?php

namespace App\Http\Controllers\Api;

use App\Actions\Lots\DeleteLot;
use App\Actions\Lots\UpdateLot;
use App\Http\Controllers\Controller;
use App\Http\Requests\LotRequest;
use App\Http\Resources\LotResource;
use App\Models\Lot;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class LotController extends Controller
{
    private const RELATIONS = ['subdivision', 'owner', 'payer', 'activeMeter'];

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'subdivision_id' => ['nullable', 'integer'],
            'data' => ['nullable', Rule::in(['complete', 'incomplete'])],
        ]);

        $lots = Lot::query()
            ->visibleTo($request->user())
            ->with(self::RELATIONS)
            ->when($filters['search'] ?? null, fn ($query, string $search) => $query->search($search))
            ->when($filters['subdivision_id'] ?? null, fn ($query, $id) => $query->where('subdivision_id', $id))
            ->when(($filters['data'] ?? null) === 'complete', fn ($query) => $query->complete())
            ->when(($filters['data'] ?? null) === 'incomplete', fn ($query) => $query->incomplete())
            ->inOrder()
            ->paginate(25);

        return LotResource::collection($lots);
    }

    public function show(Lot $lot): LotResource
    {
        Gate::authorize('view', $lot);

        return new LotResource($lot->load([
            ...self::RELATIONS,
            'meters' => fn ($query) => $query->orderByDesc('id'),
        ]));
    }

    public function update(LotRequest $request, Lot $lot, UpdateLot $updateLot): LotResource
    {
        return $this->show($updateLot->handle($lot, $request->validated()));
    }

    public function destroy(Lot $lot, DeleteLot $deleteLot): Response
    {
        Gate::authorize('delete', $lot);

        $deleteLot->handle($lot);

        return response()->noContent();
    }
}

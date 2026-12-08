<?php

namespace App\Http\Controllers\Api;

use App\Actions\Lots\ChangeMeter;
use App\Actions\Lots\DeleteMeter;
use App\Actions\Lots\RegisterMeter;
use App\Http\Controllers\Controller;
use App\Http\Requests\MeterChangeRequest;
use App\Http\Requests\MeterRequest;
use App\Http\Resources\MeterResource;
use App\Models\Lot;
use App\Models\Meter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class MeterController extends Controller
{
    public function store(MeterRequest $request, Lot $lot, RegisterMeter $registerMeter): JsonResponse
    {
        return $this->created($registerMeter->handle($lot, $request->validated()));
    }

    public function change(MeterChangeRequest $request, Lot $lot, ChangeMeter $changeMeter): JsonResponse
    {
        return $this->created($changeMeter->handle($lot, $request->validated()));
    }

    /**
     * Corrige los datos del medidor actual. Los retirados son historial y no cambian.
     */
    public function update(MeterRequest $request, Meter $meter): MeterResource
    {
        if ($meter->removed_at) {
            throw ValidationException::withMessages(['serial_number' => 'Este medidor ya fue retirado y no se puede editar.']);
        }

        $meter->update($request->validated());

        return new MeterResource($meter);
    }

    public function destroy(Meter $meter, DeleteMeter $deleteMeter): Response
    {
        Gate::authorize('update', $meter->lot);

        $deleteMeter->handle($meter);

        return response()->noContent();
    }

    private function created(Meter $meter): JsonResponse
    {
        return (new MeterResource($meter))->response()->setStatusCode(Response::HTTP_CREATED);
    }
}

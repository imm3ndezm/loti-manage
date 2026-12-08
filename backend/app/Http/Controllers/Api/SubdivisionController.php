<?php

namespace App\Http\Controllers\Api;

use App\Actions\Lots\CreateLots;
use App\Actions\Subdivisions\CreateSubdivision;
use App\Actions\Subdivisions\DeleteSubdivision;
use App\Actions\Subdivisions\SetRate;
use App\Actions\Subdivisions\UpdateSubdivision;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\AddLotsRequest;
use App\Http\Requests\SubdivisionRateRequest;
use App\Http\Requests\SubdivisionRequest;
use App\Http\Resources\SubdivisionResource;
use App\Models\Subdivision;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Gate;

class SubdivisionController extends Controller
{
    /**
     * Sin paginar: son pocas, y la lista completa se usa en los filtros y formularios.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        return SubdivisionResource::collection(
            Subdivision::query()
                ->visibleTo($request->user())
                ->with('currentRate')
                ->withCount($this->counts())
                ->orderBy('name')
                ->get()
        );
    }

    public function show(Request $request, Subdivision $subdivision): SubdivisionResource
    {
        Gate::authorize('view', $subdivision);

        return $this->details($request, $subdivision);
    }

    public function store(SubdivisionRequest $request, CreateSubdivision $createSubdivision): JsonResponse
    {
        $subdivision = $createSubdivision->handle([...$request->validated(), 'blocks' => $request->blocks()]);

        return $this->details($request, $subdivision)->response()->setStatusCode(Response::HTTP_CREATED);
    }

    public function update(SubdivisionRequest $request, Subdivision $subdivision, UpdateSubdivision $updateSubdivision): SubdivisionResource
    {
        return $this->details($request, $updateSubdivision->handle($subdivision, $request->validated()));
    }

    public function destroy(Subdivision $subdivision, DeleteSubdivision $deleteSubdivision): Response
    {
        Gate::authorize('delete', $subdivision);

        $deleteSubdivision->handle($subdivision);

        return response()->noContent();
    }

    public function setRate(SubdivisionRateRequest $request, Subdivision $subdivision, SetRate $setRate): SubdivisionResource
    {
        $data = $request->validated();

        $setRate->handle($subdivision, $data['month'], Arr::only($data, SetRate::AMOUNTS));

        return $this->details($request, $subdivision);
    }

    public function addLots(AddLotsRequest $request, Subdivision $subdivision, CreateLots $createLots): JsonResponse
    {
        return response()->json(
            ['created' => $createLots->handle($subdivision, $request->blocks())],
            Response::HTTP_CREATED,
        );
    }

    private function details(Request $request, Subdivision $subdivision): SubdivisionResource
    {
        $subdivision->load('currentRate')->loadCount($this->counts());

        // El historial de tarifas y los demás cobradores son solo para la oficina.
        if (! $request->user()->hasRole(Role::Collector)) {
            $subdivision->load([
                'rates' => fn ($query) => $query->with('author')->orderByDesc('effective_from'),
                'collectors' => fn ($query) => $query->orderBy('name'),
            ]);
        }

        return new SubdivisionResource($subdivision);
    }

    /**
     * @return array<int|string, mixed>
     */
    private function counts(): array
    {
        return ['lots', 'lots as incomplete_lots_count' => fn ($query) => $query->incomplete()];
    }
}

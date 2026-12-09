<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CustomerRequest;
use App\Http\Resources\CustomerResource;
use App\Models\Customer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class CustomerController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', Customer::class);

        $filters = $request->validate(['search' => ['nullable', 'string', 'max:100']]);

        $customers = Customer::query()
            ->with([
                'ownedLots' => fn ($query) => $query->inOrder(),
                'paidLots' => fn ($query) => $query->inOrder(),
            ])
            ->when($filters['search'] ?? null, fn ($query, string $search) => $query->search($search))
            ->orderBy('full_name')
            ->orderBy('id')
            ->paginate(25);

        return CustomerResource::collection($customers);
    }

    public function store(CustomerRequest $request): JsonResponse
    {
        return (new CustomerResource(Customer::query()->create($request->validated())))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function update(CustomerRequest $request, Customer $customer): CustomerResource
    {
        $customer->update($request->validated());

        return new CustomerResource($customer);
    }

    public function destroy(Customer $customer): Response
    {
        Gate::authorize('delete', $customer);

        DB::transaction(function () use ($customer) {
            // Espera si en este momento alguien le está asignando un lote.
            $customer = Customer::query()->lockForUpdate()->findOrFail($customer->getKey());

            if ($customer->ownedLots()->exists() || $customer->paidLots()->exists()) {
                throw ValidationException::withMessages([
                    'customer' => 'Este cliente tiene lotes. Cambie primero el propietario o responsable de pago de esos lotes.',
                ]);
            }

            if ($customer->payments()->exists()) {
                throw ValidationException::withMessages([
                    'customer' => 'Este cliente tiene pagos registrados y no se puede borrar.',
                ]);
            }

            $customer->delete();
        });

        return response()->noContent();
    }
}

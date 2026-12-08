<?php

namespace App\Http\Controllers\Api;

use App\Actions\Users\CreateUser;
use App\Actions\Users\ResetUserPassword;
use App\Actions\Users\ResetUserTwoFactor;
use App\Actions\Users\UpdateUser;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\UserRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\TemporaryPassword;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', User::class);

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', Rule::enum(Role::class)],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
        ]);

        $users = User::query()
            ->with(['subdivisions' => fn ($query) => $query->orderBy('name')])
            ->when($filters['search'] ?? null, function ($query, string $search) {
                $term = '%'.addcslashes($search, '%_\\').'%';

                $query->where(fn ($query) => $query
                    ->whereLike('name', $term)
                    ->orWhereLike('username', $term));
            })
            ->when($filters['role'] ?? null, fn ($query, string $role) => $query->where('role', $role))
            ->when($filters['status'] ?? null, fn ($query, string $status) => $query->where('is_active', $status === 'active'))
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(25);

        return UserResource::collection($users);
    }

    public function store(UserRequest $request, CreateUser $createUser): JsonResponse
    {
        $data = $request->validated();
        $password = TemporaryPassword::generate();

        $user = $createUser->handle(
            Arr::only($data, ['name', 'username', 'email']),
            Role::from($data['role']),
            $password,
            subdivisionIds: $data['subdivision_ids'] ?? [],
        );

        return (new UserResource($user->load('subdivisions')))
            ->additional(['temporary_password' => $password])
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function update(UserRequest $request, User $user, UpdateUser $updateUser): UserResource
    {
        $user = $updateUser->handle($request->user(), $user, $request->validated());

        return new UserResource($user->load('subdivisions'));
    }

    public function resetPassword(User $user, ResetUserPassword $resetPassword): JsonResponse
    {
        Gate::authorize('resetCredentials', $user);

        return response()->json(['temporary_password' => $resetPassword->handle($user)]);
    }

    public function resetTwoFactor(User $user, ResetUserTwoFactor $resetTwoFactor): Response
    {
        Gate::authorize('resetCredentials', $user);

        $resetTwoFactor->handle($user);

        return response()->noContent();
    }
}

<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

/**
 * Gives an existing account the admin role, for example:
 *   php artisan rasalanka:make-admin admin@example.com
 * Admins cannot be created through the public register endpoint.
 */
class MakeAdmin extends Command
{
    protected $signature = 'rasalanka:make-admin {email : Email of an existing user}';

    protected $description = 'Give an existing user the admin role';

    public function handle(): int
    {
        $user = User::query()->where('email', $this->argument('email'))->first();

        if ($user === null) {
            $this->error('No user has that email. Register the account first.');

            return self::FAILURE;
        }

        $user->forceFill(['role' => User::ROLE_ADMIN, 'is_active' => true, 'disabled_at' => null])->save();
        $this->info("{$user->email} is now an admin.");

        return self::SUCCESS;
    }
}

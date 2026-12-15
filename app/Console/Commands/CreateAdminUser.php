<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;

use function Laravel\Prompts\password;

#[Signature('admin:create {email : The address the admin signs in with} {--name=Admin : The name shown in the admin panel}')]
#[Description('Create an account that can sign in to the games admin panel')]
class CreateAdminUser extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $email = $this->argument('email');

        $validator = Validator::make(['email' => $email], [
            'email' => ['required', 'email', 'unique:users,email'],
        ], [
            'email.unique' => "An account for {$email} already exists.",
        ]);

        if ($validator->fails()) {
            $this->components->error($validator->errors()->first('email'));

            return self::FAILURE;
        }

        $password = password(
            label: 'Password',
            required: true,
            validate: fn (string $value): ?string => mb_strlen($value) < 8 ? 'Use at least 8 characters.' : null,
        );

        $confirmation = password(label: 'Confirm password', required: true);

        if ($password !== $confirmation) {
            $this->components->error('The passwords don’t match. No account was created.');

            return self::FAILURE;
        }

        User::create([
            'name' => $this->option('name'),
            'email' => $email,
            'password' => $password,
        ]);

        $this->components->info("{$email} can now sign in at ".route('admin.login'));

        return self::SUCCESS;
    }
}

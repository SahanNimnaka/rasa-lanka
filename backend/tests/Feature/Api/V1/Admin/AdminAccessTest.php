<?php

namespace Tests\Feature\Api\V1\Admin;

class AdminAccessTest extends AdminApiTestCase
{
    public function test_guest_gets_401(): void
    {
        $this->getJson('/api/v1/admin/me')->assertStatus(401)->assertJsonPath('error.code', 'UNAUTHENTICATED');
    }

    public function test_normal_user_gets_403(): void
    {
        $this->actingAs($this->member)->getJson('/api/v1/admin/recipes')
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'FORBIDDEN');
    }

    public function test_admin_can_reach_admin_routes(): void
    {
        $this->asAdmin()->getJson('/api/v1/admin/me')
            ->assertOk()
            ->assertJsonPath('data.email', 'admin@example.com')
            ->assertJsonPath('data.role', 'admin')
            ->assertJsonPath('data.is_active', true);
    }

    public function test_disabled_admin_is_blocked(): void
    {
        $this->admin->forceFill(['is_active' => false, 'disabled_at' => now()])->save();

        $this->asAdmin()->getJson('/api/v1/admin/me')
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'ACCOUNT_DISABLED');
    }

    public function test_disabled_user_cannot_log_in(): void
    {
        $this->member->forceFill(['is_active' => false])->save();

        $this->postJson('/api/v1/auth/login', ['email' => 'member@example.com', 'password' => 'password'])
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'ACCOUNT_DISABLED');

        $this->assertGuest('web');
    }

    public function test_disabled_user_is_blocked_from_normal_protected_routes(): void
    {
        $this->member->forceFill(['is_active' => false])->save();

        $this->actingAs($this->member->fresh())->getJson('/api/v1/saved-recipes')
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'ACCOUNT_DISABLED');
    }

    public function test_make_admin_command_promotes_a_user(): void
    {
        $this->artisan('rasalanka:make-admin', ['email' => 'member@example.com'])->assertExitCode(0);
        $this->assertTrue($this->member->fresh()->isAdmin());

        $this->artisan('rasalanka:make-admin', ['email' => 'nobody@example.com'])->assertExitCode(1);
    }
}

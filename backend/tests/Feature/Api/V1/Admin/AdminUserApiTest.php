<?php

namespace Tests\Feature\Api\V1\Admin;

class AdminUserApiTest extends AdminApiTestCase
{
    public function test_admin_lists_and_searches_users(): void
    {
        $this->asAdmin()->getJson('/api/v1/admin/users')
            ->assertOk()->assertJsonCount(2, 'data')->assertJsonStructure(['data' => [['id', 'email', 'is_active', 'scans_count', 'joined_at']]]);

        $this->getJson('/api/v1/admin/users?search=member')
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.email', 'member@example.com');
    }

    public function test_admin_disables_and_enables_a_user(): void
    {
        $this->asAdmin()->patchJson("/api/v1/admin/users/{$this->member->id}/disable")
            ->assertOk()->assertJsonPath('data.is_active', false);
        $this->assertFalse($this->member->fresh()->is_active);
        $this->assertNotNull($this->member->fresh()->disabled_at);

        $this->getJson('/api/v1/admin/users?status=disabled')->assertJsonCount(1, 'data');

        $this->patchJson("/api/v1/admin/users/{$this->member->id}/enable")
            ->assertOk()->assertJsonPath('data.is_active', true)->assertJsonPath('data.disabled_at', null);
    }

    public function test_admin_cannot_disable_themselves(): void
    {
        $this->asAdmin()->patchJson("/api/v1/admin/users/{$this->admin->id}/disable")
            ->assertStatus(409)->assertJsonPath('error.code', 'CANNOT_DISABLE_SELF');
    }
}

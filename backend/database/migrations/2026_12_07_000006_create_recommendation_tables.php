<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * recommendations: one row for each recipe the system suggested to a user.
 * recommendation_feedback: a user's 1 to 5 star rating of a suggestion.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recommendations', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('detection_id')->nullable()->constrained('detections')->nullOnDelete();
            $table->foreignId('recipe_id')->constrained('recipes')->cascadeOnDelete();
            $table->unsignedSmallInteger('rank');
            $table->decimal('score', 5, 4)->nullable();
            $table->timestamps();

            $table->index(['recipe_id', 'created_at']);
        });

        Schema::create('recommendation_feedback', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('recommendation_id')->constrained('recommendations')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedTinyInteger('rating');
            $table->text('comment')->nullable();
            $table->timestamps();

            $table->unique(['recommendation_id', 'user_id']);
            $table->index('rating');
        });

        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE recommendations ADD CONSTRAINT recommendations_rank_positive CHECK (rank >= 1)');
            DB::statement('ALTER TABLE recommendation_feedback ADD CONSTRAINT recommendation_feedback_rating_range CHECK (rating BETWEEN 1 AND 5)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('recommendation_feedback');
        Schema::dropIfExists('recommendations');
    }
};

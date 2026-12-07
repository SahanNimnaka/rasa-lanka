<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * detections: one row each time a user scans a photo.
 * detection_items: one row for each ingredient the model found in that photo
 * (this is the predictions log the admin reviews and can flag as wrong).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('detections', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('image_path')->nullable();
            $table->string('model_version', 60);
            $table->timestamps();

            $table->index('created_at');
        });

        Schema::create('detection_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('detection_id')->constrained('detections')->cascadeOnDelete();
            $table->foreignId('ingredient_id')->constrained('ingredients')->restrictOnDelete();
            $table->decimal('confidence', 5, 4);
            $table->json('bounding_box')->nullable();
            $table->boolean('is_flagged_wrong')->default(false)->index();
            $table->foreignId('corrected_ingredient_id')->nullable()->constrained('ingredients')->nullOnDelete();
            $table->text('flag_note')->nullable();
            $table->foreignId('flagged_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('flagged_at')->nullable();
            $table->timestamps();

            $table->index(['ingredient_id', 'created_at']);
            $table->index('confidence');
        });

        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE detection_items ADD CONSTRAINT detection_items_confidence_range CHECK (confidence >= 0 AND confidence <= 1)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('detection_items');
        Schema::dropIfExists('detections');
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * is_detectable: true only for ingredients the image model can see in a photo.
 * model_class_label: the label the model outputs for it (for example "brinjal").
 * Several ingredients can share one label, such as potatoes and small potatoes.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ingredients', function (Blueprint $table): void {
            $table->boolean('is_detectable')->default(false)->index();
            $table->string('model_class_label', 50)->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('ingredients', function (Blueprint $table): void {
            $table->dropIndex(['is_detectable']);
            $table->dropIndex(['model_class_label']);
            $table->dropColumn(['is_detectable', 'model_class_label']);
        });
    }
};

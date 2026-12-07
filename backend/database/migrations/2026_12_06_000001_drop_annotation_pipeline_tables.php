<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

/**
 * The old image annotation pipeline was removed from the project.
 * This drops its tables from databases that were created before the removal.
 * A fresh database never had them, so every drop is "if exists".
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::disableForeignKeyConstraints();

        foreach ([
            'annotation_review_actions',
            'annotation_labels',
            'annotation_record_images',
            'annotation_validation_issues',
            'annotation_validation_runs',
            'annotation_records',
        ] as $table) {
            Schema::dropIfExists($table);
        }

        Schema::enableForeignKeyConstraints();
    }

    public function down(): void
    {
        // The annotation pipeline is gone for good; nothing to restore.
    }
};

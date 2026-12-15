<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('game_plays', function (Blueprint $table) {
            $table->id();
            $table->string('game', 32);
            $table->unsignedInteger('score');
            $table->boolean('won');
            $table->unsignedSmallInteger('duration_seconds')->nullable();
            $table->json('stats')->nullable();
            $table->timestamps();

            // "today's best": max(score) for one game since the start of the kiosk day
            $table->index(['game', 'created_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('game_plays');
    }
};

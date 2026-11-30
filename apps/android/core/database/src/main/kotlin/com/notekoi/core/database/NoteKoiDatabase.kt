package com.notekoi.core.database

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Dao
interface DownloadedFileDao {
    @Query("SELECT * FROM downloaded_files ORDER BY savedAtEpochMs DESC")
    fun observeAll(): Flow<List<DownloadedFileEntity>>

    @Query("SELECT * FROM downloaded_files WHERE resourceId = :resourceId")
    suspend fun getById(resourceId: String): DownloadedFileEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(entity: DownloadedFileEntity)

    @Query("DELETE FROM downloaded_files WHERE resourceId = :resourceId")
    suspend fun deleteById(resourceId: String)

    @Query("DELETE FROM downloaded_files WHERE isProtected = 1")
    suspend fun deleteAllProtected()

    @Query("UPDATE downloaded_files SET latestKnownVersionNo = :latestVersion WHERE resourceId = :resourceId")
    suspend fun updateLatestKnownVersion(resourceId: String, latestVersion: Int)
}

@Dao
interface ReadingProgressDao {
    @Query("SELECT * FROM reading_progress ORDER BY lastOpenedEpochMs DESC LIMIT 10")
    fun observeRecent(): Flow<List<ReadingProgressEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(entity: ReadingProgressEntity)

    @Query("DELETE FROM reading_progress WHERE isProtected = 1")
    suspend fun deleteAllProtected()
}

@Database(
    entities = [DownloadedFileEntity::class, ReadingProgressEntity::class],
    version = 1,
    exportSchema = false,
)
abstract class NoteKoiDatabase : RoomDatabase() {
    abstract fun downloadedFileDao(): DownloadedFileDao
    abstract fun readingProgressDao(): ReadingProgressDao
}

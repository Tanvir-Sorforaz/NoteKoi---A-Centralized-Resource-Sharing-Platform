package com.notekoi.core.database;

import android.database.Cursor;
import android.os.CancellationSignal;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.room.CoroutinesRoom;
import androidx.room.EntityInsertionAdapter;
import androidx.room.RoomDatabase;
import androidx.room.RoomSQLiteQuery;
import androidx.room.SharedSQLiteStatement;
import androidx.room.util.CursorUtil;
import androidx.room.util.DBUtil;
import androidx.sqlite.db.SupportSQLiteStatement;
import java.lang.Class;
import java.lang.Exception;
import java.lang.Object;
import java.lang.Override;
import java.lang.String;
import java.lang.SuppressWarnings;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import javax.annotation.processing.Generated;
import kotlin.Unit;
import kotlin.coroutines.Continuation;
import kotlinx.coroutines.flow.Flow;

@Generated("androidx.room.RoomProcessor")
@SuppressWarnings({"unchecked", "deprecation"})
public final class DownloadedFileDao_Impl implements DownloadedFileDao {
  private final RoomDatabase __db;

  private final EntityInsertionAdapter<DownloadedFileEntity> __insertionAdapterOfDownloadedFileEntity;

  private final SharedSQLiteStatement __preparedStmtOfDeleteById;

  private final SharedSQLiteStatement __preparedStmtOfDeleteAllProtected;

  private final SharedSQLiteStatement __preparedStmtOfUpdateLatestKnownVersion;

  public DownloadedFileDao_Impl(@NonNull final RoomDatabase __db) {
    this.__db = __db;
    this.__insertionAdapterOfDownloadedFileEntity = new EntityInsertionAdapter<DownloadedFileEntity>(__db) {
      @Override
      @NonNull
      protected String createQuery() {
        return "INSERT OR REPLACE INTO `downloaded_files` (`resourceId`,`title`,`courseName`,`mimeType`,`sizeBytes`,`versionNo`,`latestKnownVersionNo`,`isProtected`,`encryptedPath`,`mediaStoreUri`,`savedAtEpochMs`) VALUES (?,?,?,?,?,?,?,?,?,?,?)";
      }

      @Override
      protected void bind(@NonNull final SupportSQLiteStatement statement,
          @NonNull final DownloadedFileEntity entity) {
        statement.bindString(1, entity.getResourceId());
        statement.bindString(2, entity.getTitle());
        statement.bindString(3, entity.getCourseName());
        statement.bindString(4, entity.getMimeType());
        statement.bindLong(5, entity.getSizeBytes());
        statement.bindLong(6, entity.getVersionNo());
        statement.bindLong(7, entity.getLatestKnownVersionNo());
        final int _tmp = entity.isProtected() ? 1 : 0;
        statement.bindLong(8, _tmp);
        if (entity.getEncryptedPath() == null) {
          statement.bindNull(9);
        } else {
          statement.bindString(9, entity.getEncryptedPath());
        }
        if (entity.getMediaStoreUri() == null) {
          statement.bindNull(10);
        } else {
          statement.bindString(10, entity.getMediaStoreUri());
        }
        statement.bindLong(11, entity.getSavedAtEpochMs());
      }
    };
    this.__preparedStmtOfDeleteById = new SharedSQLiteStatement(__db) {
      @Override
      @NonNull
      public String createQuery() {
        final String _query = "DELETE FROM downloaded_files WHERE resourceId = ?";
        return _query;
      }
    };
    this.__preparedStmtOfDeleteAllProtected = new SharedSQLiteStatement(__db) {
      @Override
      @NonNull
      public String createQuery() {
        final String _query = "DELETE FROM downloaded_files WHERE isProtected = 1";
        return _query;
      }
    };
    this.__preparedStmtOfUpdateLatestKnownVersion = new SharedSQLiteStatement(__db) {
      @Override
      @NonNull
      public String createQuery() {
        final String _query = "UPDATE downloaded_files SET latestKnownVersionNo = ? WHERE resourceId = ?";
        return _query;
      }
    };
  }

  @Override
  public Object upsert(final DownloadedFileEntity entity,
      final Continuation<? super Unit> $completion) {
    return CoroutinesRoom.execute(__db, true, new Callable<Unit>() {
      @Override
      @NonNull
      public Unit call() throws Exception {
        __db.beginTransaction();
        try {
          __insertionAdapterOfDownloadedFileEntity.insert(entity);
          __db.setTransactionSuccessful();
          return Unit.INSTANCE;
        } finally {
          __db.endTransaction();
        }
      }
    }, $completion);
  }

  @Override
  public Object deleteById(final String resourceId, final Continuation<? super Unit> $completion) {
    return CoroutinesRoom.execute(__db, true, new Callable<Unit>() {
      @Override
      @NonNull
      public Unit call() throws Exception {
        final SupportSQLiteStatement _stmt = __preparedStmtOfDeleteById.acquire();
        int _argIndex = 1;
        _stmt.bindString(_argIndex, resourceId);
        try {
          __db.beginTransaction();
          try {
            _stmt.executeUpdateDelete();
            __db.setTransactionSuccessful();
            return Unit.INSTANCE;
          } finally {
            __db.endTransaction();
          }
        } finally {
          __preparedStmtOfDeleteById.release(_stmt);
        }
      }
    }, $completion);
  }

  @Override
  public Object deleteAllProtected(final Continuation<? super Unit> $completion) {
    return CoroutinesRoom.execute(__db, true, new Callable<Unit>() {
      @Override
      @NonNull
      public Unit call() throws Exception {
        final SupportSQLiteStatement _stmt = __preparedStmtOfDeleteAllProtected.acquire();
        try {
          __db.beginTransaction();
          try {
            _stmt.executeUpdateDelete();
            __db.setTransactionSuccessful();
            return Unit.INSTANCE;
          } finally {
            __db.endTransaction();
          }
        } finally {
          __preparedStmtOfDeleteAllProtected.release(_stmt);
        }
      }
    }, $completion);
  }

  @Override
  public Object updateLatestKnownVersion(final String resourceId, final int latestVersion,
      final Continuation<? super Unit> $completion) {
    return CoroutinesRoom.execute(__db, true, new Callable<Unit>() {
      @Override
      @NonNull
      public Unit call() throws Exception {
        final SupportSQLiteStatement _stmt = __preparedStmtOfUpdateLatestKnownVersion.acquire();
        int _argIndex = 1;
        _stmt.bindLong(_argIndex, latestVersion);
        _argIndex = 2;
        _stmt.bindString(_argIndex, resourceId);
        try {
          __db.beginTransaction();
          try {
            _stmt.executeUpdateDelete();
            __db.setTransactionSuccessful();
            return Unit.INSTANCE;
          } finally {
            __db.endTransaction();
          }
        } finally {
          __preparedStmtOfUpdateLatestKnownVersion.release(_stmt);
        }
      }
    }, $completion);
  }

  @Override
  public Flow<List<DownloadedFileEntity>> observeAll() {
    final String _sql = "SELECT * FROM downloaded_files ORDER BY savedAtEpochMs DESC";
    final RoomSQLiteQuery _statement = RoomSQLiteQuery.acquire(_sql, 0);
    return CoroutinesRoom.createFlow(__db, false, new String[] {"downloaded_files"}, new Callable<List<DownloadedFileEntity>>() {
      @Override
      @NonNull
      public List<DownloadedFileEntity> call() throws Exception {
        final Cursor _cursor = DBUtil.query(__db, _statement, false, null);
        try {
          final int _cursorIndexOfResourceId = CursorUtil.getColumnIndexOrThrow(_cursor, "resourceId");
          final int _cursorIndexOfTitle = CursorUtil.getColumnIndexOrThrow(_cursor, "title");
          final int _cursorIndexOfCourseName = CursorUtil.getColumnIndexOrThrow(_cursor, "courseName");
          final int _cursorIndexOfMimeType = CursorUtil.getColumnIndexOrThrow(_cursor, "mimeType");
          final int _cursorIndexOfSizeBytes = CursorUtil.getColumnIndexOrThrow(_cursor, "sizeBytes");
          final int _cursorIndexOfVersionNo = CursorUtil.getColumnIndexOrThrow(_cursor, "versionNo");
          final int _cursorIndexOfLatestKnownVersionNo = CursorUtil.getColumnIndexOrThrow(_cursor, "latestKnownVersionNo");
          final int _cursorIndexOfIsProtected = CursorUtil.getColumnIndexOrThrow(_cursor, "isProtected");
          final int _cursorIndexOfEncryptedPath = CursorUtil.getColumnIndexOrThrow(_cursor, "encryptedPath");
          final int _cursorIndexOfMediaStoreUri = CursorUtil.getColumnIndexOrThrow(_cursor, "mediaStoreUri");
          final int _cursorIndexOfSavedAtEpochMs = CursorUtil.getColumnIndexOrThrow(_cursor, "savedAtEpochMs");
          final List<DownloadedFileEntity> _result = new ArrayList<DownloadedFileEntity>(_cursor.getCount());
          while (_cursor.moveToNext()) {
            final DownloadedFileEntity _item;
            final String _tmpResourceId;
            _tmpResourceId = _cursor.getString(_cursorIndexOfResourceId);
            final String _tmpTitle;
            _tmpTitle = _cursor.getString(_cursorIndexOfTitle);
            final String _tmpCourseName;
            _tmpCourseName = _cursor.getString(_cursorIndexOfCourseName);
            final String _tmpMimeType;
            _tmpMimeType = _cursor.getString(_cursorIndexOfMimeType);
            final long _tmpSizeBytes;
            _tmpSizeBytes = _cursor.getLong(_cursorIndexOfSizeBytes);
            final int _tmpVersionNo;
            _tmpVersionNo = _cursor.getInt(_cursorIndexOfVersionNo);
            final int _tmpLatestKnownVersionNo;
            _tmpLatestKnownVersionNo = _cursor.getInt(_cursorIndexOfLatestKnownVersionNo);
            final boolean _tmpIsProtected;
            final int _tmp;
            _tmp = _cursor.getInt(_cursorIndexOfIsProtected);
            _tmpIsProtected = _tmp != 0;
            final String _tmpEncryptedPath;
            if (_cursor.isNull(_cursorIndexOfEncryptedPath)) {
              _tmpEncryptedPath = null;
            } else {
              _tmpEncryptedPath = _cursor.getString(_cursorIndexOfEncryptedPath);
            }
            final String _tmpMediaStoreUri;
            if (_cursor.isNull(_cursorIndexOfMediaStoreUri)) {
              _tmpMediaStoreUri = null;
            } else {
              _tmpMediaStoreUri = _cursor.getString(_cursorIndexOfMediaStoreUri);
            }
            final long _tmpSavedAtEpochMs;
            _tmpSavedAtEpochMs = _cursor.getLong(_cursorIndexOfSavedAtEpochMs);
            _item = new DownloadedFileEntity(_tmpResourceId,_tmpTitle,_tmpCourseName,_tmpMimeType,_tmpSizeBytes,_tmpVersionNo,_tmpLatestKnownVersionNo,_tmpIsProtected,_tmpEncryptedPath,_tmpMediaStoreUri,_tmpSavedAtEpochMs);
            _result.add(_item);
          }
          return _result;
        } finally {
          _cursor.close();
        }
      }

      @Override
      protected void finalize() {
        _statement.release();
      }
    });
  }

  @Override
  public Object getById(final String resourceId,
      final Continuation<? super DownloadedFileEntity> $completion) {
    final String _sql = "SELECT * FROM downloaded_files WHERE resourceId = ?";
    final RoomSQLiteQuery _statement = RoomSQLiteQuery.acquire(_sql, 1);
    int _argIndex = 1;
    _statement.bindString(_argIndex, resourceId);
    final CancellationSignal _cancellationSignal = DBUtil.createCancellationSignal();
    return CoroutinesRoom.execute(__db, false, _cancellationSignal, new Callable<DownloadedFileEntity>() {
      @Override
      @Nullable
      public DownloadedFileEntity call() throws Exception {
        final Cursor _cursor = DBUtil.query(__db, _statement, false, null);
        try {
          final int _cursorIndexOfResourceId = CursorUtil.getColumnIndexOrThrow(_cursor, "resourceId");
          final int _cursorIndexOfTitle = CursorUtil.getColumnIndexOrThrow(_cursor, "title");
          final int _cursorIndexOfCourseName = CursorUtil.getColumnIndexOrThrow(_cursor, "courseName");
          final int _cursorIndexOfMimeType = CursorUtil.getColumnIndexOrThrow(_cursor, "mimeType");
          final int _cursorIndexOfSizeBytes = CursorUtil.getColumnIndexOrThrow(_cursor, "sizeBytes");
          final int _cursorIndexOfVersionNo = CursorUtil.getColumnIndexOrThrow(_cursor, "versionNo");
          final int _cursorIndexOfLatestKnownVersionNo = CursorUtil.getColumnIndexOrThrow(_cursor, "latestKnownVersionNo");
          final int _cursorIndexOfIsProtected = CursorUtil.getColumnIndexOrThrow(_cursor, "isProtected");
          final int _cursorIndexOfEncryptedPath = CursorUtil.getColumnIndexOrThrow(_cursor, "encryptedPath");
          final int _cursorIndexOfMediaStoreUri = CursorUtil.getColumnIndexOrThrow(_cursor, "mediaStoreUri");
          final int _cursorIndexOfSavedAtEpochMs = CursorUtil.getColumnIndexOrThrow(_cursor, "savedAtEpochMs");
          final DownloadedFileEntity _result;
          if (_cursor.moveToFirst()) {
            final String _tmpResourceId;
            _tmpResourceId = _cursor.getString(_cursorIndexOfResourceId);
            final String _tmpTitle;
            _tmpTitle = _cursor.getString(_cursorIndexOfTitle);
            final String _tmpCourseName;
            _tmpCourseName = _cursor.getString(_cursorIndexOfCourseName);
            final String _tmpMimeType;
            _tmpMimeType = _cursor.getString(_cursorIndexOfMimeType);
            final long _tmpSizeBytes;
            _tmpSizeBytes = _cursor.getLong(_cursorIndexOfSizeBytes);
            final int _tmpVersionNo;
            _tmpVersionNo = _cursor.getInt(_cursorIndexOfVersionNo);
            final int _tmpLatestKnownVersionNo;
            _tmpLatestKnownVersionNo = _cursor.getInt(_cursorIndexOfLatestKnownVersionNo);
            final boolean _tmpIsProtected;
            final int _tmp;
            _tmp = _cursor.getInt(_cursorIndexOfIsProtected);
            _tmpIsProtected = _tmp != 0;
            final String _tmpEncryptedPath;
            if (_cursor.isNull(_cursorIndexOfEncryptedPath)) {
              _tmpEncryptedPath = null;
            } else {
              _tmpEncryptedPath = _cursor.getString(_cursorIndexOfEncryptedPath);
            }
            final String _tmpMediaStoreUri;
            if (_cursor.isNull(_cursorIndexOfMediaStoreUri)) {
              _tmpMediaStoreUri = null;
            } else {
              _tmpMediaStoreUri = _cursor.getString(_cursorIndexOfMediaStoreUri);
            }
            final long _tmpSavedAtEpochMs;
            _tmpSavedAtEpochMs = _cursor.getLong(_cursorIndexOfSavedAtEpochMs);
            _result = new DownloadedFileEntity(_tmpResourceId,_tmpTitle,_tmpCourseName,_tmpMimeType,_tmpSizeBytes,_tmpVersionNo,_tmpLatestKnownVersionNo,_tmpIsProtected,_tmpEncryptedPath,_tmpMediaStoreUri,_tmpSavedAtEpochMs);
          } else {
            _result = null;
          }
          return _result;
        } finally {
          _cursor.close();
          _statement.release();
        }
      }
    }, $completion);
  }

  @NonNull
  public static List<Class<?>> getRequiredConverters() {
    return Collections.emptyList();
  }
}

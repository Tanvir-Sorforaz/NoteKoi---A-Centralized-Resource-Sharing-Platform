package com.notekoi.core.database;

import android.database.Cursor;
import androidx.annotation.NonNull;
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
public final class ReadingProgressDao_Impl implements ReadingProgressDao {
  private final RoomDatabase __db;

  private final EntityInsertionAdapter<ReadingProgressEntity> __insertionAdapterOfReadingProgressEntity;

  private final SharedSQLiteStatement __preparedStmtOfDeleteAllProtected;

  public ReadingProgressDao_Impl(@NonNull final RoomDatabase __db) {
    this.__db = __db;
    this.__insertionAdapterOfReadingProgressEntity = new EntityInsertionAdapter<ReadingProgressEntity>(__db) {
      @Override
      @NonNull
      protected String createQuery() {
        return "INSERT OR REPLACE INTO `reading_progress` (`resourceId`,`title`,`courseName`,`mimeType`,`isProtected`,`lastPage`,`totalPages`,`lastOpenedEpochMs`) VALUES (?,?,?,?,?,?,?,?)";
      }

      @Override
      protected void bind(@NonNull final SupportSQLiteStatement statement,
          @NonNull final ReadingProgressEntity entity) {
        statement.bindString(1, entity.getResourceId());
        statement.bindString(2, entity.getTitle());
        statement.bindString(3, entity.getCourseName());
        statement.bindString(4, entity.getMimeType());
        final int _tmp = entity.isProtected() ? 1 : 0;
        statement.bindLong(5, _tmp);
        statement.bindLong(6, entity.getLastPage());
        statement.bindLong(7, entity.getTotalPages());
        statement.bindLong(8, entity.getLastOpenedEpochMs());
      }
    };
    this.__preparedStmtOfDeleteAllProtected = new SharedSQLiteStatement(__db) {
      @Override
      @NonNull
      public String createQuery() {
        final String _query = "DELETE FROM reading_progress WHERE isProtected = 1";
        return _query;
      }
    };
  }

  @Override
  public Object upsert(final ReadingProgressEntity entity,
      final Continuation<? super Unit> $completion) {
    return CoroutinesRoom.execute(__db, true, new Callable<Unit>() {
      @Override
      @NonNull
      public Unit call() throws Exception {
        __db.beginTransaction();
        try {
          __insertionAdapterOfReadingProgressEntity.insert(entity);
          __db.setTransactionSuccessful();
          return Unit.INSTANCE;
        } finally {
          __db.endTransaction();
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
  public Flow<List<ReadingProgressEntity>> observeRecent() {
    final String _sql = "SELECT * FROM reading_progress ORDER BY lastOpenedEpochMs DESC LIMIT 10";
    final RoomSQLiteQuery _statement = RoomSQLiteQuery.acquire(_sql, 0);
    return CoroutinesRoom.createFlow(__db, false, new String[] {"reading_progress"}, new Callable<List<ReadingProgressEntity>>() {
      @Override
      @NonNull
      public List<ReadingProgressEntity> call() throws Exception {
        final Cursor _cursor = DBUtil.query(__db, _statement, false, null);
        try {
          final int _cursorIndexOfResourceId = CursorUtil.getColumnIndexOrThrow(_cursor, "resourceId");
          final int _cursorIndexOfTitle = CursorUtil.getColumnIndexOrThrow(_cursor, "title");
          final int _cursorIndexOfCourseName = CursorUtil.getColumnIndexOrThrow(_cursor, "courseName");
          final int _cursorIndexOfMimeType = CursorUtil.getColumnIndexOrThrow(_cursor, "mimeType");
          final int _cursorIndexOfIsProtected = CursorUtil.getColumnIndexOrThrow(_cursor, "isProtected");
          final int _cursorIndexOfLastPage = CursorUtil.getColumnIndexOrThrow(_cursor, "lastPage");
          final int _cursorIndexOfTotalPages = CursorUtil.getColumnIndexOrThrow(_cursor, "totalPages");
          final int _cursorIndexOfLastOpenedEpochMs = CursorUtil.getColumnIndexOrThrow(_cursor, "lastOpenedEpochMs");
          final List<ReadingProgressEntity> _result = new ArrayList<ReadingProgressEntity>(_cursor.getCount());
          while (_cursor.moveToNext()) {
            final ReadingProgressEntity _item;
            final String _tmpResourceId;
            _tmpResourceId = _cursor.getString(_cursorIndexOfResourceId);
            final String _tmpTitle;
            _tmpTitle = _cursor.getString(_cursorIndexOfTitle);
            final String _tmpCourseName;
            _tmpCourseName = _cursor.getString(_cursorIndexOfCourseName);
            final String _tmpMimeType;
            _tmpMimeType = _cursor.getString(_cursorIndexOfMimeType);
            final boolean _tmpIsProtected;
            final int _tmp;
            _tmp = _cursor.getInt(_cursorIndexOfIsProtected);
            _tmpIsProtected = _tmp != 0;
            final int _tmpLastPage;
            _tmpLastPage = _cursor.getInt(_cursorIndexOfLastPage);
            final int _tmpTotalPages;
            _tmpTotalPages = _cursor.getInt(_cursorIndexOfTotalPages);
            final long _tmpLastOpenedEpochMs;
            _tmpLastOpenedEpochMs = _cursor.getLong(_cursorIndexOfLastOpenedEpochMs);
            _item = new ReadingProgressEntity(_tmpResourceId,_tmpTitle,_tmpCourseName,_tmpMimeType,_tmpIsProtected,_tmpLastPage,_tmpTotalPages,_tmpLastOpenedEpochMs);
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

  @NonNull
  public static List<Class<?>> getRequiredConverters() {
    return Collections.emptyList();
  }
}

package com.notekoi.feature.upload;

import android.content.Context;
import androidx.work.WorkerParameters;
import com.notekoi.core.network.NoteKoiApi;
import dagger.internal.DaggerGenerated;
import dagger.internal.QualifierMetadata;
import dagger.internal.ScopeMetadata;
import javax.annotation.processing.Generated;
import javax.inject.Provider;

@ScopeMetadata
@QualifierMetadata
@DaggerGenerated
@Generated(
    value = "dagger.internal.codegen.ComponentProcessor",
    comments = "https://dagger.dev"
)
@SuppressWarnings({
    "unchecked",
    "rawtypes",
    "KotlinInternal",
    "KotlinInternalInJava",
    "cast",
    "deprecation"
})
public final class UploadWorker_Factory {
  private final Provider<NoteKoiApi> apiProvider;

  public UploadWorker_Factory(Provider<NoteKoiApi> apiProvider) {
    this.apiProvider = apiProvider;
  }

  public UploadWorker get(Context appContext, WorkerParameters workerParams) {
    return newInstance(appContext, workerParams, apiProvider.get());
  }

  public static UploadWorker_Factory create(Provider<NoteKoiApi> apiProvider) {
    return new UploadWorker_Factory(apiProvider);
  }

  public static UploadWorker newInstance(Context appContext, WorkerParameters workerParams,
      NoteKoiApi api) {
    return new UploadWorker(appContext, workerParams, api);
  }
}

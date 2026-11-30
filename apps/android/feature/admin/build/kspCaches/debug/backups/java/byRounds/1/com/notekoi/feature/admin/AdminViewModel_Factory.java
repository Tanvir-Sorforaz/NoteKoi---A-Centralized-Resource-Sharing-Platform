package com.notekoi.feature.admin;

import com.notekoi.core.network.NoteKoiApi;
import dagger.internal.DaggerGenerated;
import dagger.internal.Factory;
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
public final class AdminViewModel_Factory implements Factory<AdminViewModel> {
  private final Provider<NoteKoiApi> apiProvider;

  public AdminViewModel_Factory(Provider<NoteKoiApi> apiProvider) {
    this.apiProvider = apiProvider;
  }

  @Override
  public AdminViewModel get() {
    return newInstance(apiProvider.get());
  }

  public static AdminViewModel_Factory create(Provider<NoteKoiApi> apiProvider) {
    return new AdminViewModel_Factory(apiProvider);
  }

  public static AdminViewModel newInstance(NoteKoiApi api) {
    return new AdminViewModel(api);
  }
}

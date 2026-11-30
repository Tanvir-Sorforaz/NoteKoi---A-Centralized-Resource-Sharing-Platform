package com.notekoi.feature.inbox;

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
public final class InboxViewModel_Factory implements Factory<InboxViewModel> {
  private final Provider<NoteKoiApi> apiProvider;

  public InboxViewModel_Factory(Provider<NoteKoiApi> apiProvider) {
    this.apiProvider = apiProvider;
  }

  @Override
  public InboxViewModel get() {
    return newInstance(apiProvider.get());
  }

  public static InboxViewModel_Factory create(Provider<NoteKoiApi> apiProvider) {
    return new InboxViewModel_Factory(apiProvider);
  }

  public static InboxViewModel newInstance(NoteKoiApi api) {
    return new InboxViewModel(api);
  }
}
